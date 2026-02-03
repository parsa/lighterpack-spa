<style lang="scss">

#itemImageDialog {
    width: 640px;

    .imageUploadDescription {
        margin-bottom: 19px;
    }
}
</style>

<template>
    <modal id="lpImageDialog" :shown="shown" @hide="shown = false">
        <img :src="imageUrl">
    </modal>
</template>

<script>
import modal from './modal.vue';
import { bus } from '../bus';

export default {
    name: 'ItemViewImage',
    components: {
        modal,
    },
    data() {
        return {
            imageUrl: '',
            shown: false,
            _busHandler: null,
        };
    },
    mounted() {
        this._busHandler = (imageUrl) => {
            this.shown = true;
            this.imageUrl = imageUrl;
        };
        bus.on('viewItemImage', this._busHandler);
    },
    beforeUnmount() {
        if (this._busHandler) {
            bus.off('viewItemImage', this._busHandler);
        }
    },
};
</script>

