export default {
    name: 'PageJump',

    template: `
<form v-if="pageCount > 1" class="cheat-page-jump" @submit.prevent="jump">
    <input v-model="draft" type="text" inputmode="numeric" enterkeyhint="go" autocomplete="off"
        :aria-label="label" @focus="$event.target.select()" @keydown.stop @keyup.stop>
    <span>/ {{ pageCount }}</span>
    <v-btn type="submit" text small>跳转</v-btn>
</form>
    `,

    props: {
        page: { type: Number, required: true },
        pageCount: { type: Number, required: true },
        label: { type: String, default: '页码' }
    },

    data () {
        return { draft: String(this.page) }
    },

    watch: {
        page (value) {
            this.draft = String(value)
        }
    },

    methods: {
        jump () {
            const text = this.draft.trim()
            if (!/^-?\d+$/.test(text)) {
                this.draft = String(this.page)
                return
            }
            const page = Math.min(this.pageCount, Math.max(1, Number(text)))
            this.draft = String(page)
            if (page !== this.page) this.$emit('jump', page)
        }
    }
}
