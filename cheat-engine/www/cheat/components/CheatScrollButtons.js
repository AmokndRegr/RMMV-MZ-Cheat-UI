const axes = {
    x: { position: 'scrollLeft', size: 'clientWidth', extent: 'scrollWidth', overflow: 'overflowX' },
    y: { position: 'scrollTop', size: 'clientHeight', extent: 'scrollHeight', overflow: 'overflowY' }
}

const directions = [
    { axis: 'x', step: -1, label: '向左滚动', icon: 'mdi-chevron-left' },
    { axis: 'x', step: 1, label: '向右滚动', icon: 'mdi-chevron-right' },
    { axis: 'y', step: -1, label: '向上滚动', icon: 'mdi-chevron-up' },
    { axis: 'y', step: 1, label: '向下滚动', icon: 'mdi-chevron-down' }
]

export default {
    name: 'CheatScrollButtons',

    template: `
<div v-show="buttons.length" class="cheat-scroll-buttons" role="group" aria-label="滚动控制">
    <v-btn v-for="button in buttons" :key="button.label" icon small :disabled="button.disabled"
        :aria-label="button.label" :title="button.label" @click="scroll(button)">
        <v-icon>{{ button.icon }}</v-icon>
    </v-btn>
</div>
    `,

    data () {
        return { buttons: [] }
    },

    mounted () {
        this.frame = this.$el.parentElement
        this.content = this.frame.querySelector('.cheat-modal-content')
        this.targetPath = []
        this.frame.addEventListener('touchstart', this.rememberTarget, { capture: true, passive: true })
        this.frame.addEventListener('click', this.rememberTarget, true)
        this.frame.addEventListener('scroll', this.scheduleRefresh, true)
        window.addEventListener('resize', this.scheduleRefresh)
        if (typeof ResizeObserver === 'function') {
            this.resizeObserver = new ResizeObserver(this.scheduleRefresh)
            this.resizeObserver.observe(this.content)
            this.resizeObserver.observe(this.frame.querySelector('.cheat-modal-nav'))
        }
        this.scheduleRefresh()
    },

    beforeDestroy () {
        this.frame.removeEventListener('touchstart', this.rememberTarget, true)
        this.frame.removeEventListener('click', this.rememberTarget, true)
        this.frame.removeEventListener('scroll', this.scheduleRefresh, true)
        window.removeEventListener('resize', this.scheduleRefresh)
        if (this.resizeObserver) this.resizeObserver.disconnect()
        clearTimeout(this.refreshTimer)
        this.frame = null
    },

    methods: {
        rememberTarget (event) {
            if (!(event.target instanceof Element) || this.$el.contains(event.target)) return

            // A click can replace its row or even change the whole panel.
            // Keep the ancestor chain so the nearest surviving container stays selected.
            this.targetPath = []
            for (let element = event.target; element && element !== this.frame; element = element.parentElement) {
                this.targetPath.push(element)
            }
            this.scheduleRefresh()
        },

        scrollTarget (axis) {
            const { size, extent, overflow } = axes[axis]
            const start = this.targetPath.find(element => this.frame.contains(element)) || this.content
            for (let element = start; element !== this.frame; element = element.parentElement) {
                if (element[extent] - element[size] > 1 && /^(auto|scroll|overlay)$/.test(getComputedStyle(element)[overflow])) {
                    return element
                }
            }
            return null
        },

        scheduleRefresh () {
            if (!this.frame || this.refreshTimer) return
            this.refreshTimer = setTimeout(() => {
                this.refreshTimer = null
                const targets = { x: this.scrollTarget('x'), y: this.scrollTarget('y') }
                const buttons = directions.filter(({ axis }) => targets[axis]).map(direction => {
                    const { axis, step } = direction
                    const element = targets[axis]
                    const { position, size, extent } = axes[axis]
                    const disabled = step < 0 ? element[position] < 1 : element[extent] - element[size] - element[position] < 1
                    return { ...direction, disabled }
                })
                if (buttons.length !== this.buttons.length || buttons.some((button, index) =>
                    button.label !== this.buttons[index].label || button.disabled !== this.buttons[index].disabled)) {
                    this.buttons = buttons
                    this.$nextTick(this.scheduleRefresh)
                }
            }, 0)
        },

        scroll ({ axis, step }) {
            const target = this.scrollTarget(axis)
            if (!target) return
            const { position, size } = axes[axis]
            target[position] += step * Math.max(1, Math.floor(target[size] * 0.85))
            this.scheduleRefresh()
        }
    }
}
