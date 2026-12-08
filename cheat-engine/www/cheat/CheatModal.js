import GeneralPanel from './panels/GeneralPanel.js'
import HealthSettingPanel from './panels/HealthSettingPanel.js'
import StatsSettingPanel from './panels/StatsSettingPanel.js'
import ItemSettingPanel from './panels/ItemSettingPanel.js'
import WeaponSettingPanel from './panels/WeaponSettingPanel.js'
import ArmorSettingPanel from './panels/ArmorSettingPanel.js'
import VariableSettingPanel from './panels/VariableSettingPanel.js'
import SwitchSettingPanel from './panels/SwitchSettingPanel.js'
import SaveRecallPanel from './panels/SaveRecallPanel.js'
import TeleportPanel from './panels/TeleportPanel.js'
import MapEventPanel from './panels/MapEventPanel.js'
import ShortcutPanel from './panels/ShortcutPanel.js'
import TranslateSettingsPanel from './panels/TranslateSettingsPanel.js'
import CheatScrollButtons from './components/CheatScrollButtons.js'

export default {
    name: 'CheatModal',

    components: {
        GeneralPanel,
        HealthSettingPanel,
        StatsSettingPanel,
        ItemSettingPanel,
        WeaponSettingPanel,
        ArmorSettingPanel,
        VariableSettingPanel,
        SwitchSettingPanel,
        SaveRecallPanel,
        TeleportPanel,
        MapEventPanel,
        ShortcutPanel,
        TranslateSettingsPanel,
        CheatScrollButtons
    },

    // default  width="700" height="400"
    // 为了适配手机屏幕，改为百分比宽高，但限制最大宽高
    template: `
<v-card 
    dark
    class="z-index-cheat-0"
    :width="isMapEventPanel ? '95vw' : '80vw'"
    height="90vh"
    :style="{ maxWidth: isMapEventPanel ? '1120px' : '775px', maxHeight: '550px' }">
    <div class="cheat-modal-frame">
      <div class="cheat-modal-layout">
        <div class="cheat-modal-nav pa-2 hide-scrollbar">
            <v-treeview
                :active.sync="navTreeModel"
                transition
                return-object
                open-all
                dense
                :items="navTreeItems"
                activatable
                item-key="name"
                open-on-click
                @update:active="onNavTreeUpdate">
                <template v-slot:label="{item}">
                    <v-icon v-text="item.icon" small class="mx-0 px-0 align-self-center"></v-icon>
                    <span class="subtitle-2">{{item.name}}</span>
                </template>
            </v-treeview>
        </div>
        <v-divider vertical></v-divider>
        <div class="cheat-modal-content pa-2 hide-scrollbar">
            <component :is="currentComponentName"></component>
        </div>
      </div>
      <cheat-scroll-buttons></cheat-scroll-buttons>
    </div>
</v-card>
    `,

    model: {
        prop: 'currentComponentName',
        event: 'change'
    },

    props: {
        currentComponentName: {
            type: String
        }
    },

    data () {
      return {
          navTreeModel: undefined,

          navTreeItems: [
              {
                  name: '常用',
                  icon: 'mdi-hammer-screwdriver',
                  component: 'general-panel'
              },
              {
                  name: '战斗',
                  icon: 'mdi-battery-70',
                  component: 'health-setting-panel'
              },
              {
                  name: '等级/属性',
                  icon: 'mdi-sword-cross',
                  component: 'stats-setting-panel'
              },
              {
                  name: '物品',
                  icon: 'mdi-bag-personal-outline',
                  children: [
                      {
                          name: '道具',
                          icon: 'mdi-flask-empty-plus',
                          component: 'item-setting-panel'
                      },
                      {
                          name: '武器',
                          icon: 'mdi-sword',
                          component: 'weapon-setting-panel'
                      },
                      {
                          name: '防具',
                          icon: 'mdi-shield-plus',
                          component: 'armor-setting-panel'
                      }
                  ]
              },
              {
                  name: '变量',
                  icon: 'mdi-variable',
                  component: 'variable-setting-panel'
              },
              {
                  name: '开关',
                  icon: 'mdi-toggle-switch',
                  component: 'switch-setting-panel'
              },
              {
                  name: '存读位置',
                  icon: 'mdi-map-marker-plus',
                  component: 'save-recall-panel'
              },
              {
                  name: '传送',
                  icon: 'mdi-run-fast',
                  component: 'teleport-panel'
              },
              {
                  name: '地图事件',
                  icon: 'mdi-map-search',
                  component: 'map-event-panel'
              },
            {
                  name: '快捷键',
                  icon: 'mdi-keyboard-outline',
                  component: 'shortcut-panel'
              },
            //   {
            //       name: '清除状态',
            //       icon: 'mdi-water-off',
            //       component: ''
            //   },
            //   {
            //       name: 'Settings',
            //       icon: 'mdi-cog',
            //       children: [
            //           {
            //               name: 'Translate',
            //               icon: 'mdi-google-translate',
            //               component: 'translate-settings-panel'
            //           }
            //       ]
            //   }
          ]
      }
    },

    computed: {
        isMapEventPanel () {
            return this.currentComponentName === 'map-event-panel'
        },
        componentNameToNavItem () {
            const ret = {}
            this.iterateLeaf(this.navTreeItems, item => {
                ret[item.component] = item
            })
            return ret
        }
    },

    mounted () {
        let navItem = this.componentNameToNavItem[this.currentComponentName]

        if (!navItem) {
            navItem = Object.values(this.componentNameToNavItem)[0]
            this.$emit('change', navItem.component)
        }
        this.navTreeModel = [navItem]
    },

    methods: {
        onNavTreeUpdate (data) {
            if (data && data.length === 1) {
                this.$emit('change', data[0].component)
            }
        },

        iterateLeaf (node, leafFunc) {
            if (Array.isArray(node)) {
                for (const item of node) {
                    this.iterateLeaf(item, leafFunc)
                }
            } else if (Object.hasOwnProperty.call(node, 'children')) {
                this.iterateLeaf(node.children, leafFunc)
            } else {
                leafFunc(node)
            }
        }
    }
}
