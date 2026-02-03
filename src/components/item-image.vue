<style lang="scss">
</style>

<template>
    <div>
        <modal id="itemImageDialog" :shown="shown" @hide="shown = false">
            <div class="columns">
                <div class="lpHalf">
                    <h2>Add image by URL</h2>
                    <form id="itemImageUrlForm" @submit.prevent="saveImageUrl()">
                        <input id="itemImageUrl" v-model="imageUrl" type="text" placeholder="Image URL">
                        <input type="submit" class="lpButton" value="Save">
                        <a class="lpHref close" @click="shown = false">Cancel</a>
                    </form>
                </div>
                <div class="lpHalf">
                    <h2>Upload image from disk</h2>
                    <template v-if="!item?.imageUrl">
                        <p class="imageUploadDescription">
                            Images are stored in your browser’s local storage; keep them small to avoid storage limits.
                        </p>
                        <button id="itemImageUpload" class="lpButton" @click="triggerImageUpload">
                            Upload Image
                        </button>
                        <a class="lpHref close" @click="shown = false">Cancel</a>
                        <p v-if="uploading">
                            Uploading image...
                        </p>
                    </template>
                    <template v-else>
                        <button id="itemImageRemove" class="lpButton" @click="removeItemImage">
                            Remove Image
                        </button>
                    </template>
                </div>
            </div>
        </modal>
        <input id="image" ref="imageInput" type="file" accept="image/*" @change="uploadImage">
    </div>
</template>

<script>
import modal from './modal.vue';
import { bus } from '../bus';

export default {
    name: 'ItemImage',
    components: {
        modal,
    },
    data() {
        return {
            imageUrl: null,
            item: null,
            uploading: false,
            shown: false,
            _busHandler: null,
        };
    },
    mounted() {
        this._busHandler = (item) => {
            this.shown = true;
            this.item = item;
            this.imageUrl = item.imageUrl;
        };
        bus.on('updateItemImage', this._busHandler);
    },
    beforeUnmount() {
        if (this._busHandler) {
            bus.off('updateItemImage', this._busHandler);
        }
    },
    methods: {
        saveImageUrl() {
            this.$store.commit('updateItemImageUrl', { imageUrl: this.imageUrl, item: this.item });
            this.shown = false;
        },
        triggerImageUpload() {
            this.$refs.imageInput.click();
        },
        uploadImage(evt) {
            const file = evt.target.files && evt.target.files[0];
            if (!file) return;

            // Conservative limit to avoid localStorage quota issues.
            if (file.size > 750000) {
                alert('Please upload a file less than 750kb (images are saved in local storage).');
                return;
            }

            const allowed = ['image/png', 'image/jpg', 'image/jpeg', 'image/gif', 'image/webp'];
            if (!allowed.includes(file.type)) {
                alert('Unsupported image type. Please use PNG, JPG, GIF, or WEBP.');
                return;
            }

            this.uploading = true;
            const reader = new FileReader();
            reader.onload = () => {
                const dataUrl = reader.result;
                this.uploading = false;
                this.$store.commit('updateItemImageUrl', { imageUrl: dataUrl, item: this.item });
                this.shown = false;
            };
            reader.onerror = () => {
                this.uploading = false;
                alert('Upload failed. Please try a smaller image.');
            };
            reader.readAsDataURL(file);
        },
        removeItemImage() {
            this.$store.commit('removeItemImage', this.item);
            this.item.image = '';
            this.item.imageUrl = '';
        },
    },
};
</script>

