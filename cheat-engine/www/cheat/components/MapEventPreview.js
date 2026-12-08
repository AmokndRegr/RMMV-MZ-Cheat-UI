import { mapPassage } from '../js/MapEventHelper.js'

const directions = [
    { id: 2, dx: 0, dy: 1, edge: [0, 1, 1, 1] },
    { id: 4, dx: -1, dy: 0, edge: [0, 0, 0, 1] },
    { id: 6, dx: 1, dy: 0, edge: [1, 0, 1, 1] },
    { id: 8, dx: 0, dy: -1, edge: [0, 0, 1, 0] }
]

export default {
    name: 'MapEventPreview',

    template: `
<div>
    <canvas ref="mapCanvas" aria-label="地图示意图" :width="width * cellSize" :height="height * cellSize"
        style="display: block; max-width: 100%; height: auto; cursor: pointer; outline: 1px solid #ccc;"
        @click="pickCell"></canvas>
    <div class="text-caption mt-2">
        <v-chip x-small color="grey">可行走</v-chip>
        <v-chip x-small color="grey darken-3">不可行走</v-chip>
        <v-chip x-small color="red">角色</v-chip>
        <v-chip x-small color="yellow" text-color="black">事件</v-chip>
        <v-chip x-small color="orange" text-color="black">敌人／移动事件</v-chip>
        <v-chip x-small color="blue">宝箱／道具</v-chip>
        <v-chip x-small color="cyan" text-color="black">选中格</v-chip>
    </div>
</div>
    `,

    props: {
        snapshot: { type: Object, required: true },
        events: { type: Array, required: true },
        player: Object,
        cell: Object,
        limited: Boolean
    },

    computed: {
        width () {
            return this.limited ? Math.min(25, this.snapshot.map.width) : this.snapshot.map.width
        },
        height () {
            return this.limited ? Math.min(25, this.snapshot.map.height) : this.snapshot.map.height
        },
        cellSize () {
            return this.limited ? 14 : Math.max(1, Math.floor(600 / Math.max(this.width, this.height)))
        },
        origin () {
            if (!this.limited) return { x: 0, y: 0 }
            const focus = this.cell || this.player || { x: 0, y: 0 }
            return {
                x: Math.min(this.snapshot.map.width - this.width, Math.max(0, focus.x - Math.floor(this.width / 2))),
                y: Math.min(this.snapshot.map.height - this.height, Math.max(0, focus.y - Math.floor(this.height / 2)))
            }
        }
    },

    mounted () {
        this.draw()
    },

    updated () {
        this.draw()
    },

    methods: {
        pickCell (event) {
            const { left, top, width, height } = this.$refs.mapCanvas.getBoundingClientRect()
            const x = Math.floor((event.clientX - left) * this.width / width)
            const y = Math.floor((event.clientY - top) * this.height / height)
            if (x >= 0 && x < this.width && y >= 0 && y < this.height) {
                this.$emit('pick', { x: this.origin.x + x, y: this.origin.y + y })
            }
        },

        canMove (x, y, direction) {
            if (this.snapshot.live) return $gamePlayer.canPass(x, y, direction.id)
            const map = this.snapshot.map
            let nextX = x + direction.dx
            let nextY = y + direction.dy
            if (map.scrollType & 2) nextX = (nextX + map.width) % map.width
            if (map.scrollType & 1) nextY = (nextY + map.height) % map.height
            return nextX >= 0 && nextX < map.width && nextY >= 0 && nextY < map.height &&
                mapPassage(map, x, y, direction.id) && mapPassage(map, nextX, nextY, 10 - direction.id)
        },

        draw () {
            const canvas = this.$refs.mapCanvas
            const ctx = canvas.getContext('2d')
            const size = this.cellSize
            const { x: startX, y: startY } = this.origin
            const drawEdges = this.width * this.height <= 2500
            ctx.clearRect(0, 0, canvas.width, canvas.height)
            for (let y = 0; y < this.height; y++) {
                for (let x = 0; x < this.width; x++) {
                    const mapX = startX + x
                    const mapY = startY + y
                    const passable = directions.some(({ id }) => this.snapshot.live
                        ? $gameMap.isPassable(mapX, mapY, id)
                        : mapPassage(this.snapshot.map, mapX, mapY, id))
                    ctx.fillStyle = passable ? '#888' : '#333'
                    ctx.fillRect(x * size, y * size, size, size)
                    if (size >= 4) {
                        ctx.strokeStyle = '#444'
                        ctx.lineWidth = 0.5
                        ctx.strokeRect(x * size, y * size, size, size)
                    }
                    if (drawEdges && passable) {
                        ctx.beginPath()
                        ctx.lineWidth = 1
                        ctx.strokeStyle = '#fff'
                        for (const direction of directions) {
                            if (this.canMove(mapX, mapY, direction)) continue
                            const [x1, y1, x2, y2] = direction.edge
                            ctx.moveTo((x + x1) * size, (y + y1) * size)
                            ctx.lineTo((x + x2) * size, (y + y2) * size)
                        }
                        ctx.stroke()
                    }
                }
            }

            for (const event of this.events) this.drawMarker(ctx, event, event.marker)
            if (this.player) this.drawMarker(ctx, this.player, 'player')
            if (this.cell) {
                const x = (this.cell.x - startX) * size
                const y = (this.cell.y - startY) * size
                ctx.fillStyle = 'rgba(0, 229, 255, 0.32)'
                ctx.fillRect(x, y, size, size)
                ctx.strokeStyle = '#00e5ff'
                ctx.lineWidth = Math.min(2, size)
                ctx.strokeRect(x + 1, y + 1, Math.max(0, size - 2), Math.max(0, size - 2))
            }
        },

        drawMarker (ctx, position, kind) {
            const x = position.x - this.origin.x
            const y = position.y - this.origin.y
            if (x < 0 || x >= this.width || y < 0 || y >= this.height) return
            const size = this.cellSize
            const left = x * size
            const top = y * size
            ctx.globalAlpha = position.erased ? 0.55 : 1
            if (kind === 'player' || kind === 'enemy') {
                ctx.fillStyle = kind === 'player' ? '#f00' : '#ff8c00'
                ctx.beginPath()
                ctx.arc(left + size / 2, top + size / 2, size / 3, 0, 2 * Math.PI)
                ctx.fill()
            } else {
                ctx.fillStyle = kind === 'treasure' ? '#06f' : '#ffd700'
                ctx.fillRect(left, top, size, size)
                if (kind === 'event' && size >= 10) {
                    ctx.fillStyle = '#000'
                    ctx.font = Math.max(8, size - 4) + 'px Arial'
                    ctx.textAlign = 'center'
                    ctx.textBaseline = 'middle'
                    ctx.fillText('EV', left + size / 2, top + size / 2)
                }
            }
            ctx.globalAlpha = 1
        }
    }
}
