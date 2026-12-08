import MapEventDetail from '../components/MapEventDetail.js'
import MapEventPreview from '../components/MapEventPreview.js'
import PageJump from '../components/PageJump.js'
import { canTeleport, currentMapId, liveMapReady, loadMap, teleportToCell } from '../js/MapEventHelper.js'

const markerCache = new WeakMap()
const treasurePattern = /treasure|chest|box|gold|coin|money|gem|jewel|loot|reward|prize|宝箱|宝物|金币|金钱|道具|奖励|宝石|たからばこ|チェスト|トレジャー/i
const enemyPattern = /enemy|monster|hostile|boss|guard|soldier|bandit|npc|敌人|敵|魔物|怪物|モンスター/i

function eventMarker (event, instance) {
    if (instance && (instance._moveType > 0 || enemyPattern.test(instance._characterName || ''))) return 'enemy'
    if (!markerCache.has(event)) {
        const pages = event.pages || []
        const commands = [].concat(...pages.filter(Boolean).map(page => page.list || []))
        const isTreasure = treasurePattern.test(event.name || '') ||
            pages.some(page => page && page.image && treasurePattern.test(page.image.characterName || '')) ||
            commands.some(command => command && command.code >= 125 && command.code <= 128)
        const isEnemy = commands.some(command => command && command.code === 301)
        markerCache.set(event, isTreasure ? 'treasure' : isEnemy ? 'enemy' : 'event')
    }
    return markerCache.get(event)
}

function readSetting (key, fallback) {
    try {
        const value = localStorage.getItem('mapEventPanel_' + key)
        return value === null ? fallback : JSON.parse(value)
    } catch (error) {
        return fallback
    }
}

function saveSetting (key, value) {
    try {
        localStorage.setItem('mapEventPanel_' + key, JSON.stringify(value))
    } catch (error) {
        // The panel can still be used with in-memory settings.
    }
}

function readIntervalInRange (value) {
    return Math.max(100, Math.min(1000, Math.round(Number(value)) || 500))
}

const SelectionTable = {
    components: { PageJump },
    props: {
        title: String,
        items: Array,
        selected: Number,
        page: Number,
        perPage: Number
    },
    template: `
<section class="map-event-list" :aria-label="title">
    <h4 class="mb-2">{{ title }}</h4>
    <v-data-table :headers="headers" :items="visibleItems" dense disable-pagination disable-sort hide-default-footer
        no-data-text="暂无条目" class="elevation-1">
        <template v-slot:item="{ item }">
            <tr :class="{ 'map-event-selected-row': item.id === selected }" @click="$emit('select', item)">
                <td>{{ item.id }}</td>
                <td>
                    <button type="button" class="map-event-row-name" :title="item.name" :aria-pressed="String(item.id === selected)"
                        @click.stop="$emit('select', item)">{{ item.name || '未命名' }}</button>
                </td>
            </tr>
        </template>
    </v-data-table>
    <div class="map-event-pagination">
        <v-select :value="perPage" :items="[5, 10, 15, 25]" :aria-label="title + '每页条数'"
            label="每页" dense hide-details @change="$emit('per-page', $event)"></v-select>
        <v-btn icon x-small :aria-label="title + '上一页'" :disabled="page <= 1" @click="$emit('page', page - 1)">
            <v-icon small>mdi-chevron-left</v-icon>
        </v-btn>
        <span class="text-caption">{{ page }} / {{ pageCount }}</span>
        <v-btn icon x-small :aria-label="title + '下一页'" :disabled="page >= pageCount" @click="$emit('page', page + 1)">
            <v-icon small>mdi-chevron-right</v-icon>
        </v-btn>
    </div>
    <page-jump :page="page" :page-count="pageCount" :label="title + '页码'" @jump="$emit('page', $event)"></page-jump>
</section>
    `,
    data () {
        return { headers: [{ text: 'ID', value: 'id', width: 36 }, { text: '名称', value: 'name' }] }
    },
    computed: {
        visibleItems () {
            const start = (this.page - 1) * this.perPage
            return this.items.slice(start, start + this.perPage)
        },
        pageCount () {
            return Math.max(1, Math.ceil(this.items.length / this.perPage))
        }
    }
}

export default {
    name: 'MapEventPanel',

    components: { SelectionTable, MapEventDetail, MapEventPreview },

    template: `
<v-card flat class="map-event-panel">
    <div class="map-event-columns">
        <selection-table title="地图列表" :items="maps" :selected="selectedMapId"
            :page="mapPage" :per-page="mapsPerPage" @select="selectMap($event.id)" @page="mapPage = $event"
            @per-page="changePageSize('map', $event)"></selection-table>
        <selection-table title="事件列表" :items="events" :selected="selectedEventId"
            :page="eventPage" :per-page="eventsPerPage" @select="selectEvent" @page="eventPage = $event"
            @per-page="changePageSize('event', $event)"></selection-table>
        <section class="map-event-details" aria-label="地图和事件详情">
            <h4 class="mb-2">{{ mapTitle }}</h4>
            <div v-if="loadError" role="alert" class="text-caption mb-2">
                {{ loadError }} <v-btn small text @click="selectMap(selectedMapId)">重试</v-btn>
            </div>
            <div v-else-if="!snapshot" class="text-caption mb-2">{{ loading ? '正在读取地图…' : '等待游戏地图载入…' }}</div>
            <template v-else>
                <map-event-preview :snapshot="snapshot" :events="events" :player="player" :cell="selectedCell"
                    :limited="limitedView" @pick="pickCell"></map-event-preview>
                <div class="map-event-preview-settings mt-2">
                    <v-switch :input-value="limitedView" label="25×25 视图" dense hide-details @change="setLimitedView"></v-switch>
                    <v-text-field :value="readInterval" label="刷新间隔 (ms)" type="number" min="100" max="1000"
                        dense outlined hide-details class="map-event-interval" @keydown.stop @change="setReadInterval"></v-text-field>
                </div>
            </template>
            <div class="d-flex flex-wrap align-center mt-2">
                <span class="text-caption mr-2">{{ selectedCell ? '(' + selectedCell.x + ', ' + selectedCell.y + ')' : '请选择地图格' }}</span>
                <v-btn small color="primary" :disabled="!selectedCell || !teleportReady" @click="teleport">传送</v-btn>
            </div>
            <map-event-detail v-if="eventDefinition && selectedEvent" :key="selectedMapId + ':' + selectedEventId"
                :event="eventDefinition" :map-id="selectedMapId" :row="selectedEvent" :live="snapshot.live"
                :revision="revision" @changed="refresh"></map-event-detail>
        </section>
    </div>
</v-card>
    `,

    data () {
        return {
            maps: [],
            events: [],
            selectedMapId: null,
            selectedEventId: null,
            pickedCell: null,
            player: null,
            snapshot: null,
            mapPage: 1,
            eventPage: 1,
            mapsPerPage: 5,
            eventsPerPage: 5,
            loading: false,
            loadError: '',
            teleportReady: false,
            limitedView: readSetting('limitedView', true),
            readInterval: readIntervalInRange(readSetting('readInterval', 500)),
            revision: 0
        }
    },

    computed: {
        mapTitle () {
            if (this.selectedMapId === null) return '地图示意图'
            const map = this.maps.find(item => item.id === this.selectedMapId)
            return '#' + this.selectedMapId + (map ? ' ' + map.name : '')
        },
        selectedEvent () {
            return this.events.find(event => event.id === this.selectedEventId)
        },
        eventDefinition () {
            return this.snapshot && this.snapshot.map.events.find(event => event && event.id === this.selectedEventId)
        },
        selectedCell () {
            if (!this.snapshot) return null
            const position = this.selectedEvent || this.pickedCell
            const map = this.snapshot.map
            if (position && Number.isInteger(position.x) && Number.isInteger(position.y) &&
                position.x >= 0 && position.y >= 0 && position.x < map.width && position.y < map.height) {
                return { x: position.x, y: position.y }
            }
            return null
        }
    },

    created () {
        this.mapLoadId = 0
        this.lastLiveMapId = 0
        this.refresh()
        this.refreshTimer = setInterval(this.refresh, this.readInterval)
    },

    beforeDestroy () {
        clearInterval(this.refreshTimer)
        this.mapLoadId++
    },

    methods: {
        refresh () {
            this.teleportReady = !!canTeleport()
            if (typeof $dataMapInfos !== 'undefined' && $dataMapInfos && this.mapInfos !== $dataMapInfos) {
                this.mapInfos = $dataMapInfos
                this.maps = $dataMapInfos.filter(Boolean).map(info => ({ id: info.id, name: info.name }))
                this.showSelectedRow('map')
            }

            if (liveMapReady()) {
                const liveId = currentMapId()
                const previousId = this.lastLiveMapId
                this.lastLiveMapId = liveId
                if (this.selectedMapId === null || (previousId !== liveId && this.selectedMapId === previousId)) {
                    this.selectMap(liveId)
                    return
                }
                if (this.selectedMapId === liveId && (!this.snapshot || !this.snapshot.live || this.snapshot.map !== $dataMap)) {
                    this.mapLoadId++
                    this.setSnapshot($dataMap, true)
                }
                if (this.snapshot && this.snapshot.live) this.updateMapRows()
            }
            this.revision++
        },

        async selectMap (id) {
            if (id === this.selectedMapId && this.snapshot) return
            const requestId = ++this.mapLoadId
            this.selectedMapId = id
            this.selectedEventId = null
            this.pickedCell = null
            this.events = []
            this.player = null
            this.eventPage = 1
            this.snapshot = null
            this.loadError = ''
            this.showSelectedRow('map')

            if (liveMapReady() && id === currentMapId()) {
                this.setSnapshot($dataMap, true)
                return
            }
            this.loading = true
            try {
                const map = await loadMap(id)
                if (requestId === this.mapLoadId) this.setSnapshot(map, false)
            } catch (error) {
                if (requestId !== this.mapLoadId) return
                this.loadError = error.message
                this.loading = false
            }
        },

        setSnapshot (map, live) {
            // Freeze the wrapper so Vue does not observe the RPG Maker data tree.
            this.snapshot = Object.freeze({ map, live })
            this.loading = false
            this.loadError = ''
            this.updateMapRows()
            this.revision++
        },

        updateMapRows () {
            const { map, live } = this.snapshot
            if (live) {
                const { x, y } = $gamePlayer
                if (!this.player || x !== this.player.x || y !== this.player.y) this.player = { x, y }
            }
            const rows = map.events.filter(Boolean).map(event => {
                const instance = live ? $gameMap.event(event.id) : null
                return {
                    id: event.id,
                    name: event.name,
                    x: instance ? instance.x : event.x,
                    y: instance ? instance.y : event.y,
                    activeIndex: instance && !instance._erased ? instance._pageIndex : -1,
                    erased: !!(instance && instance._erased),
                    marker: eventMarker(event, instance)
                }
            })
            if (rows.length !== this.events.length || rows.some((row, index) => {
                const previous = this.events[index]
                return Object.keys(row).some(key => row[key] !== previous[key])
            })) {
                this.events = rows
                this.eventPage = Math.min(this.eventPage, Math.max(1, Math.ceil(rows.length / this.eventsPerPage)))
            }
        },

        selectEvent (event) {
            this.selectedEventId = event.id
            this.pickedCell = null
            this.showSelectedRow('event')
        },

        pickCell (cell) {
            const matches = this.events.filter(event => event.x === cell.x && event.y === cell.y)
            const event = matches.find(event => event.id === this.selectedEventId) ||
                matches.find(event => !event.erased) || matches[0]
            if (event) {
                this.selectEvent(event)
            } else {
                this.selectedEventId = null
                this.pickedCell = cell
            }
        },

        showSelectedRow (list) {
            const isMap = list === 'map'
            const items = isMap ? this.maps : this.events
            const id = isMap ? this.selectedMapId : this.selectedEventId
            const perPage = isMap ? this.mapsPerPage : this.eventsPerPage
            const index = items.findIndex(item => item.id === id)
            if (index >= 0) this[list + 'Page'] = Math.floor(index / perPage) + 1
        },

        changePageSize (list, size) {
            this[list === 'map' ? 'mapsPerPage' : 'eventsPerPage'] = size
            this[list + 'Page'] = 1
            this.showSelectedRow(list)
        },

        setLimitedView (value) {
            this.limitedView = value
            saveSetting('limitedView', value)
        },

        setReadInterval (value) {
            this.readInterval = readIntervalInRange(value)
            saveSetting('readInterval', this.readInterval)
            clearInterval(this.refreshTimer)
            this.refreshTimer = setInterval(this.refresh, this.readInterval)
        },

        teleport () {
            if (!this.selectedCell) return
            teleportToCell(this.selectedMapId, this.selectedCell)
            this.refresh()
        }
    }
}
