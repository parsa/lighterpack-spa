<style lang="scss">
@import "../css/_globals";
</style>

<template>
    <modal id="copyListDialog" :shown="shown" @hide="shown = false">
        <h2>Choose the list to copy</h2>
        <select id="listToCopy" v-model="listId">
            <option v-for="list in library.lists" :key="list.id" :value="list.id">
                {{ list.name }}
            </option>
        </select>
        <br><br>
        <p class="lpWarning">
            <b>Note:</b> Copying a list will link the items between your lists. Updating an item in one list will alter that item in all other lists that item is in.
        </p>
        <a id="copyConfirm" class="lpButton" @click="copyList">Copy List</a>
        <a class="lpButton close" @click="shown = false">Cancel</a>
    </modal>
</template>

<script>
import modal from './modal.vue';
import { bus } from '../bus';

export default {
    name: 'CopyList',
    components: {
        modal,
    },
    data() {
        return {
            listId: false,
            shown: false,
            _busHandler: null,
        };
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
    },
    beforeMount() {
        this._busHandler = () => {
            this.shown = true;
        };
        bus.on('copyList', this._busHandler);
    },
    beforeUnmount() {
        if (this._busHandler) {
            bus.off('copyList', this._busHandler);
        }
    },
    methods: {
        copyList() {
            if (!this.listId) {
                return;
            }
            this.$store.commit('copyList', this.listId);
            this.shown = false;
        },
    },
};
</script>

