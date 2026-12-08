import PageJump from './PageJump.js'

export default {
    name: 'CheatDataTable',
    functional: true,

    props: {
        footerOnOverflow: Boolean
    },

    render (h, { data, props, scopedSlots, children }) {
        const initialPageSize = Number(data.attrs && data.attrs['items-per-page']) || 10
        return h('v-data-table', {
            ...data,
            attrs: { ...data.attrs, 'hide-default-footer': true },
            scopedSlots: {
                ...scopedSlots,
                footer: ({ props: footerProps, on }) => {
                    const { options, pagination } = footerProps
                    if (props.footerOnOverflow && (initialPageSize === -1 || pagination.itemsLength <= initialPageSize)) return

                    return h('v-data-footer', {
                        props: footerProps,
                        on,
                        scopedSlots: {
                            prepend: () => [h(PageJump, {
                                props: { page: options.page, pageCount: pagination.pageCount },
                                on: { jump: page => on['update:options']({ ...options, page }) }
                            })]
                        }
                    })
                }
            }
        }, children)
    }
}
