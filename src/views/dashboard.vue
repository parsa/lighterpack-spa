<style lang="scss">
@import "../css/_globals";

#header {
    align-items: baseline;
    display: flex;
    height: 60px;
    margin: 0 -20px 20px; /* lpList padding */
    position: relative;
}

#hamburger {
    cursor: pointer;
    display: inline-block;
    opacity: 0.6;
    transition: transform $transitionDurationSlow;

    &:hover {
        opacity: 1;
    }

    .lpHasSidebar & {
        transform: rotate(90deg);
    }
}

#lpListName {
    font-size: 24px;
    font-weight: 600;
    padding: 12px 15px;
}

.headerItem {
    flex: 0 0 auto;
    height: 100%;
    padding: 17px 16px;
    position: relative;

    &:first-child {
        padding-left: 20px;
    }

    .lpPopover {
        &:hover .lpTarget {
            color: $blue1;
        }
    }

    .lpTarget {
        font-weight: 600;
        padding: 17px 16px 15px;
    }

    &#lpListName {
        flex: 1 0 auto;
    }

    &.hasPopover {
        padding: 0;
    }
}
</style>

<template>
    <div v-if="library" id="main" :class="{ lpHasSidebar: library.showSidebar }">
        <sidebar />
        <div class="lpList lpTransition">
            <div id="header" class="clearfix">
                <span class="headerItem">
                    <a id="hamburger" class="lpTransition" @click="toggleSidebar"><i class="lpSprite lpHamburger" /></a>
                </span>
                <input
                    id="lpListName"
                    :value="list.name"
                    type="text"
                    class="lpListName lpSilent headerItem"
                    placeholder="List Name"
                    autocomplete="off"
                    name="lastpass-disable-search"
                    @input="updateListName"
                >
                <DataMenu />
                <span class="headerItem">
                    <a class="lpHref" @click="showHelp"><i class="lpSprite lpExpand" /> Help</a>
                </span>
                <listSettings />
                <span class="clearfix" />
            </div>

            <list />

            <div id="lpFooter">
                <div class="lpSiteBy">
                    Site by
                    <a class="lpHref" href="https://www.galenmaly.com/" target="_blank" rel="noopener noreferrer">Galen Maly</a>
                    and
                    <a class="lpHref" href="https://github.com/galenmaly/lighterpack/graphs/contributors" target="_blank" rel="noopener noreferrer">friends</a>.
                </div>
                <div class="lpContact">
                    <a class="lpHref" href="https://github.com/galenmaly/lighterpack" target="_blank" rel="noopener noreferrer">Copyleft</a>
                    LighterPack 2019
                    -
                    <a class="lpHref" href="mailto:info@lighterpack.com">Contact</a>
                </div>
            </div>
        </div>

        <globalAlerts />
        <speedbump />
        <copyList />
        <importCSV />
        <itemImage />
        <itemViewImage />
        <itemLink />
        <help />
    </div>
    <div v-else class="lpNotSupported">
        Loading...
    </div>
</template>

<script>
import globalAlerts from '../components/global-alerts.vue';
import sidebar from '../components/sidebar.vue';
import listSettings from '../components/list-settings.vue';
import DataMenu from '../components/data-menu.vue';
import help from '../components/help.vue';
import list from '../components/list.vue';

import itemImage from '../components/item-image.vue';
import itemViewImage from '../components/item-view-image.vue';
import itemLink from '../components/item-link.vue';
import importCSV from '../components/import-csv.vue';
import copyList from '../components/copy-list.vue';
import speedbump from '../components/speedbump.vue';
import { bus } from '../bus';
import { decodeShareData } from '../utils/share-url';

export default {
    name: 'Dashboard',
    components: {
        sidebar,
        listSettings,
        DataMenu,
        help,
        list,
        itemLink,
        copyList,
        importCSV,
        itemImage,
        itemViewImage,
        speedbump,
        globalAlerts,
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
        list() {
            return this.library.getListById(this.library.defaultListId);
        },
    },
    watch: {
        $route: {
            immediate: true,
            handler() {
                this.syncFromRoute();
            },
        },
    },
    methods: {
        syncFromRoute() {
            const isSharedRoute = this.$route && this.$route.name === 'shared';
            const encoded = isSharedRoute ? this.$route.params?.d : null;

            if (isSharedRoute && typeof encoded === 'string' && encoded.length) {
                try {
                    const libraryData = decodeShareData(encoded);
                    this.$store.commit('loadLibraryData', libraryData);
                    this.$store.commit('setSaveType', 'share');
                } catch (err) {
                    this.$store.state.globalAlerts.push({ message: 'Invalid share URL.' });
                    this.$router.replace('/');
                }
                return;
            }

            // Leaving shared route? restore local library.
            if (this.$store.state.saveType === 'share') {
                this.$store.dispatch('init');
            }
        },
        toggleSidebar() {
            this.$store.commit('toggleSidebar');
        },
        updateListName(evt) {
            this.$store.commit('updateListName', { id: this.list.id, name: evt.target.value });
        },
        showHelp() {
            bus.emit('showHelp');
        },
    },
};
</script>

