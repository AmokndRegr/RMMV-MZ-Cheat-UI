import { inferredPageIndex, pageConditions, readCondition, selfSwitchValue, setSelfSwitch, writeCondition } from '../js/MapEventHelper.js'

const triggerNames = ['确定键', '玩家接触', '事件接触', '自动执行', '并行处理']
const priorityNames = ['在角色下方', '与角色相同', '在角色上方']
const commandNames = {
    101: '显示文章', 102: '显示选项', 103: '输入数值', 104: '选择道具', 105: '滚动文字', 108: '注释',
    111: '条件分支', 112: '循环', 113: '中断循环', 115: '退出事件处理', 117: '公共事件', 118: '标签', 119: '跳转到标签',
    121: '控制开关', 122: '控制变量', 123: '控制独立开关', 124: '控制计时器',
    125: '增减金币', 126: '增减道具', 127: '增减武器', 128: '增减防具', 129: '更改队伍成员',
    201: '场所移动', 202: '设置交通工具位置', 203: '设置事件位置', 204: '滚动地图', 205: '设置移动路线', 206: '搭乘／离开交通工具',
    211: '更改透明状态', 212: '显示动画', 213: '显示气泡图标', 214: '暂时消除事件', 216: '更改队员跟随', 217: '集合队员',
    221: '画面淡出', 222: '画面淡入', 223: '画面色调', 224: '闪烁画面', 225: '震动画面', 230: '等待',
    231: '显示图片', 232: '移动图片', 233: '旋转图片', 234: '图片色调', 235: '消除图片', 236: '设置天气效果',
    241: '播放 BGM', 242: '淡出 BGM', 243: '保存 BGM', 244: '恢复 BGM', 245: '播放 BGS', 246: '淡出 BGS',
    249: '播放 ME', 250: '播放 SE', 251: '停止 SE', 261: '播放影片',
    281: '更改地图名称显示', 282: '更换图块组', 283: '更改战斗背景', 284: '更改远景', 285: '获取位置信息',
    301: '战斗处理', 302: '商店处理', 303: '名称输入处理',
    311: '增减 HP', 312: '增减 MP', 313: '更改状态', 314: '完全恢复', 315: '增减经验值', 316: '增减等级',
    317: '增减能力值', 318: '增减技能', 319: '更换装备', 320: '更改名称', 321: '更改职业', 326: '增减 TP',
    351: '打开菜单', 352: '打开存档界面', 353: '游戏结束', 354: '返回标题',
    355: '脚本', 356: 'MV 插件命令', 357: 'MZ 插件命令',
    401: '文章', 402: '选项分支', 403: '取消分支', 404: '选项结束', 405: '滚动文字续行', 408: '注释续行',
    411: '否则', 412: '分支结束', 413: '重复循环', 505: '移动路线步骤', 605: '商店商品',
    601: '胜利分支', 602: '逃跑分支', 603: '失败分支', 604: '战斗分支结束', 655: '脚本续行', 657: '插件命令参数'
}

export default {
    name: 'MapEventDetail',

    template: `
<section class="mt-3">
    <h4>{{ event.name || '未命名事件' }} #{{ event.id }}</h4>
    <div class="text-caption mt-1">{{ pageStatus }}</div>
    <div class="d-flex flex-wrap align-center my-2">
        <span class="text-caption mr-2">独立开关</span>
        <v-btn v-for="entry in selfSwitches" :key="entry.letter" x-small class="mr-1 my-1"
            :color="entry.on ? 'primary' : undefined" :aria-pressed="String(entry.on)"
            :aria-label="'独立开关 ' + entry.letter" @click="toggleSelfSwitch(entry)">{{ entry.letter }}</v-btn>
    </div>
    <template v-if="page">
        <v-select v-model="pageIndex" :items="pageOptions" label="查看事件页" dense outlined hide-details class="mt-3"></v-select>
        <div class="text-caption mt-2">触发方式 {{ trigger }} · 优先级 {{ priority }}</div>
        <h5 class="mt-3">出场条件</h5>
        <div v-if="!conditions.length" class="text-caption">此页无出场条件</div>
        <div v-for="(condition, index) in conditions" :key="index" class="map-event-condition py-1">
            <span>{{ condition.met ? '✓' : '○' }} {{ condition.name }}</span>
            <template v-if="condition.kind === 'variable'">
                <v-text-field v-if="condition.editable" :key="pageIndex + ':' + condition.id" :value="variableValue(condition.value)"
                    :aria-label="condition.name" inputmode="decimal" dense outlined hide-details class="map-event-variable"
                    @keydown.stop @change="changeVariable(condition, $event)"></v-text-field>
                <span v-else class="text-caption">当前值 {{ variableValue(condition.value) }}（只读）</span>
            </template>
            <v-btn v-else-if="condition.kind !== 'item' || !condition.met" x-small :disabled="!canEdit(condition)"
                @click="editCondition(condition, !condition.met)">{{ conditionAction(condition) }}</v-btn>
        </div>
        <div v-if="conditions.length" class="mt-2">
            <v-btn v-if="!confirming" small color="primary" :disabled="!canSatisfy" @click="confirming = true">一键补齐条件</v-btn>
            <template v-else>
                <p class="text-caption mb-1">将更改当前未满足的游戏状态。确认补齐本页条件？</p>
                <v-btn small color="primary" :disabled="!canSatisfy" @click="satisfy">确认补齐</v-btn>
                <v-btn small text @click="confirming = false">取消</v-btn>
            </template>
            <div v-if="status" class="text-caption mt-1" role="status">{{ status }}</div>
        </div>
        <h5 class="mt-3">事件命令</h5>
        <div v-if="!commands.length" class="text-caption">此页无事件命令</div>
        <ol v-else class="map-event-commands pa-0" aria-label="事件命令">
            <li v-for="(command, index) in commands" :key="index" :style="{ paddingLeft: command.indent + 'em' }">
                <strong>{{ command.title }}</strong><span v-if="command.text"> {{ command.text }}</span>
            </li>
        </ol>
    </template>
</section>
    `,

    props: {
        event: { type: Object, required: true },
        mapId: { type: Number, required: true },
        row: { type: Object, required: true },
        live: Boolean,
        revision: Number
    },

    data () {
        return { pageIndex: null, confirming: false, status: '' }
    },

    computed: {
        activeIndex () {
            return this.gameState.activeIndex
        },
        pageStatus () {
            if (this.row.erased) return '当前事件已擦除'
            const prefix = this.live ? '当前生效页' : '预计生效页'
            return prefix + ' · ' + (this.activeIndex < 0 ? '无' : '第 ' + (this.activeIndex + 1) + ' 页')
        },
        pageOptions () {
            return this.event.pages.map((page, index) => ({ text: '第 ' + (index + 1) + ' 页', value: index }))
        },
        page () {
            return this.event.pages[this.pageIndex]
        },
        trigger () {
            return triggerNames[this.page.trigger] || String(this.page.trigger)
        },
        priority () {
            return priorityNames[this.page.priorityType] || String(this.page.priorityType)
        },
        conditions () {
            return this.gameState.conditions
        },
        selfSwitches () {
            return this.gameState.selfSwitches
        },
        selfSwitchLetters () {
            const letters = new Set(['A', 'B', 'C', 'D'])
            for (const page of this.event.pages) {
                if (!page) continue
                if (page.conditions && page.conditions.selfSwitchValid) letters.add(page.conditions.selfSwitchCh)
                for (const command of page.list || []) {
                    if (!command || !command.parameters) continue
                    if (command.code === 123) letters.add(command.parameters[0])
                    if (command.code === 111 && command.parameters[0] === 2) letters.add(command.parameters[1])
                }
            }
            return Array.from(letters).filter(letter => typeof letter === 'string')
        },
        gameState () {
            // The revision invalidates engine state read outside Vue's reactivity.
            return {
                revision: this.revision,
                activeIndex: this.live ? this.row.activeIndex : inferredPageIndex(this.mapId, this.event),
                conditions: this.page ? pageConditions(this.page).map(condition => readCondition(this.mapId, this.event.id, condition)) : [],
                selfSwitches: this.selfSwitchLetters.map(letter => ({ letter, on: selfSwitchValue(this.mapId, this.event.id, letter) }))
            }
        },
        canSatisfy () {
            const pending = this.conditions.filter(condition => !condition.met)
            return pending.length > 0 && pending.every(condition => condition.editable)
        },
        commands () {
            if (!this.page) return []
            return (this.page.list || []).filter(command => command && command.code !== 0).map(command => {
                const params = command.parameters || []
                return {
                    indent: Math.min(12, Math.max(0, command.indent || 0)),
                    title: (commandNames[command.code] || '命令') + ' [' + command.code + ']',
                    text: params.map(value => typeof value === 'string' ? value : JSON.stringify(value)).join(' · ')
                }
            })
        }
    },

    watch: {
        pageIndex () {
            this.status = ''
            this.confirming = false
        }
    },

    created () {
        this.pageIndex = Math.max(0, this.activeIndex)
    },

    methods: {
        canEdit (condition) {
            if (condition.kind === 'actor' && condition.met) {
                return condition.editable && $gameParty.members().some(actor => actor.actorId() !== condition.id && actor.isAlive())
            }
            return condition.editable
        },
        variableValue (value) {
            if (typeof value !== 'object') return String(value)
            return Array.isArray(value) ? '数组' : '对象'
        },
        conditionAction (condition) {
            if (condition.kind === 'item') return '获得 1 个'
            if (condition.kind === 'actor') return condition.met ? '移出队伍' : '加入队伍'
            return condition.met ? '关闭' : '打开'
        },
        changeVariable (condition, input) {
            const text = String(input).trim()
            const value = Number(text)
            if (!text || !Number.isFinite(value)) {
                this.status = '请输入有效数值。'
                return
            }
            this.editCondition(condition, value)
        },
        editCondition (condition, value) {
            this.status = ''
            writeCondition(this.mapId, this.event.id, condition, value)
            this.$emit('changed')
        },
        toggleSelfSwitch (entry) {
            const value = selfSwitchValue(this.mapId, this.event.id, entry.letter)
            setSelfSwitch(this.mapId, this.event.id, entry.letter, !value)
            this.$emit('changed')
        },
        satisfy () {
            const pending = pageConditions(this.page).map(condition => readCondition(this.mapId, this.event.id, condition))
                .filter(condition => !condition.met)
            this.confirming = false
            if (!pending.every(condition => condition.editable)) return
            for (const condition of pending) {
                writeCondition(this.mapId, this.event.id, condition, condition.kind === 'variable' ? condition.minimum : true)
            }
            this.$emit('changed')
            const remaining = pending.filter(condition => !readCondition(this.mapId, this.event.id, condition).met)
            this.status = remaining.length ? '部分条件仍未满足。' : '本页的出场条件已满足。'
        }
    }
}
