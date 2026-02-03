<style lang="scss">
</style>

<template>
    <modal id="itemLinkDialog" :shown="shown" @hide="shown = false">
        <h2>Add a link for this item</h2>
        <form id="itemLinkForm" @submit.prevent="addLink">
            <input v-model="url" type="text" d="itemLink" placeholder="Item Link">
            <input type="submit" class="lpButton" value="Save">
            <a class="lpHref close" @click="shown = false">Cancel</a>
        </form>
    </modal>
</template>

<script>
import modal from './modal.vue';
import { bus } from '../bus';

export default {
    name: 'ItemLink',
    components: {
        modal,
    },
    data() {
        return {
            url: '',
            item: false,
            shown: false,
            _busHandler: null,
        };
    },
    beforeMount() {
        this._busHandler = (item) => {
            this.shown = true;
            this.item = item;
            this.url = item.url;
        };
        bus.on('updateItemLink', this._busHandler);
    },
    beforeUnmount() {
        if (this._busHandler) {
            bus.off('updateItemLink', this._busHandler);
        }
    },
    methods: {
        addLink() {
            this.$store.commit('updateItemLink', { url: this.url, item: this.item });
            this.shown = false;
        },
    },
};
</script>

