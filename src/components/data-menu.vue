<style lang="scss">
#dataMenu .lpContent {
    width: 360px;
}

#dataMenu .lpContent a {
    display: block;
    margin-bottom: 6px;
}

#dataMenu .lpContent a:last-child {
    margin-bottom: 0;
}

#shareUrlInput {
    width: 100%;
}
</style>

<template>
    <span v-if="library" id="dataMenu" class="headerItem hasPopover">
        <Popover :shown="shown" @hide="shown = false">
            <template #target>
                <span @click="toggle"><i class="lpSprite lpSpriteDownload" /> Data</span>
            </template>
            <template #content>
                <div>
                    <p v-if="isSharedView" class="lpWarning">
                        <strong>Shared view:</strong> edits are not saved to your browser unless you import.
                        <a class="lpHref" @click="importSharedToLocal">Import now</a>
                    </p>

                    <a class="lpHref" @click="exportCurrentListCsv"><i class="lpSprite lpSpriteDownload" /> Export current list (CSV)</a>
                    <a class="lpHref" @click="exportLibraryJson"><i class="lpSprite lpSpriteDownload" /> Export library (JSON)</a>
                    <a class="lpHref" @click="triggerImportLibraryJson"><i class="lpSprite lpSpriteUpload" /> Import library (JSON)</a>

                    <hr>
                    <a class="lpHref" @click="shareCurrentListUrl"><i class="lpSprite lpLink" /> Share current list (URL)</a>
                    <a class="lpHref" @click="shareLibraryUrl"><i class="lpSprite lpLink" /> Share full library (URL)</a>

                    <div v-if="shareUrl" class="lpFields" style="margin-top: 10px;">
                        <label for="shareUrlInput"><strong>Share URL</strong></label>
                        <input id="shareUrlInput" v-select-on-focus type="text" readonly :value="shareUrl">
                        <a class="lpHref" @click="copyShareUrl">Copy to clipboard</a>
                    </div>

                    <hr>
                    <a class="lpHref" @click="resetLocalData"><i class="lpSprite lpSpriteRemove" /> Reset local data</a>

                    <input
                        ref="importJsonInput"
                        class="lpInvisible"
                        type="file"
                        accept="application/json,.json"
                        @change="importLibraryJson"
                    >
                </div>
            </template>
        </Popover>
    </span>
</template>

<script>
import Popover from './popover.vue';
import { MgToWeight } from '../utils/weight';
import { bus } from '../bus';
import { buildShareLibraryData, buildShareUrl, encodeShareData } from '../utils/share-url';

const fullUnits = {
    oz: 'ounce',
    lb: 'pound',
    g: 'gram',
    kg: 'kilogram',
};

export default {
    name: 'DataMenu',
    components: {
        Popover,
    },
    data() {
        return {
            shown: false,
            shareUrl: '',
        };
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
        isSharedView() {
            return this.$store.state.saveType === 'share';
        },
        list() {
            return this.library.getListById(this.library.defaultListId);
        },
    },
    methods: {
        toggle(evt) {
            evt.stopPropagation();
            this.shown = !this.shown;
        },
        downloadTextFile({ filename, mimeType, text }) {
            const blob = new Blob([text], { type: mimeType });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        },
        escapeCsvField(value) {
            if (value === null || typeof value === 'undefined') {
                return '';
            }
            const str = String(value);
            const escaped = str.replace(/"/g, '""');
            if (/[",\n\r]/.test(escaped)) {
                return `"${escaped}"`;
            }
            return escaped;
        },
        exportCurrentListCsv() {
            const header = 'Item Name,Category,desc,qty,weight,unit,url,price,worn,consumable\n';
            let out = header;

            for (const i in this.list.categoryIds) {
                const category = this.library.getCategoryById(this.list.categoryIds[i]);
                if (!category) continue;

                for (const j in category.categoryItems) {
                    const categoryItem = category.categoryItems[j];
                    if (!categoryItem) continue;

                    const item = this.library.getItemById(categoryItem.itemId);
                    if (!item) continue;

                    const row = [
                        item.name,
                        category.name,
                        item.description,
                        `${categoryItem.qty}`,
                        `${MgToWeight(item.weight, item.authorUnit)}`,
                        fullUnits[item.authorUnit] || item.authorUnit,
                        item.url || '',
                        `${item.price}`,
                        categoryItem.worn ? 'Worn' : '',
                        categoryItem.consumable ? 'Consumable' : '',
                    ].map(this.escapeCsvField);

                    out += `${row.join(',')}\n`;
                }
            }

            let filename = this.list.name || `${this.list.id}`;
            filename = filename.replace(/[^a-z0-9\-]/gi, '_');
            this.downloadTextFile({ filename: `${filename}.csv`, mimeType: 'text/csv', text: out });
            this.shown = false;
        },
        exportLibraryJson() {
            const data = this.library.save();
            const text = JSON.stringify(data, null, 2);
            const date = new Date().toISOString().slice(0, 10);
            this.downloadTextFile({ filename: `lighterpack-library-${date}.json`, mimeType: 'application/json', text });
            this.shown = false;
        },
        triggerImportLibraryJson() {
            this.$refs.importJsonInput.click();
        },
        async copyShareUrl() {
            if (!this.shareUrl) return;
            try {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(this.shareUrl);
                }
            } catch (err) {
                // ignore; user can copy manually
            }
        },
        shareCurrentListUrl() {
            try {
                const libraryData = buildShareLibraryData(this.library, { onlyCurrentList: true });
                const encoded = encodeShareData(libraryData);
                this.shareUrl = buildShareUrl(encoded);
                this.copyShareUrl();
            } catch (err) {
                alert('Unable to generate share URL.');
            }
        },
        shareLibraryUrl() {
            try {
                const libraryData = buildShareLibraryData(this.library, { onlyCurrentList: false });
                const encoded = encodeShareData(libraryData);
                this.shareUrl = buildShareUrl(encoded);
                this.copyShareUrl();
            } catch (err) {
                alert('Unable to generate share URL.');
            }
        },
        importSharedToLocal() {
            this.$store.commit('setSaveType', 'local');
            this.$store.commit('persistLibraryToLocalStorage');
            this.shown = false;
        },
        importLibraryJson(evt) {
            const file = evt.target.files && evt.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = () => {
                try {
                    const parsed = JSON.parse(reader.result);
                    if (!parsed || !Array.isArray(parsed.items) || !Array.isArray(parsed.categories) || !Array.isArray(parsed.lists)) {
                        alert('Invalid library file (missing items/categories/lists).');
                        return;
                    }
                    this.$store.commit('loadLibraryData', parsed);
                    this.$store.commit('setSaveType', 'local');
                    this.$store.commit('persistLibraryToLocalStorage');
                    this.shown = false;
                } catch (err) {
                    alert('Unable to parse JSON. Please verify the file.');
                }
            };
            reader.onerror = () => {
                alert('Unable to read file.');
            };
            reader.readAsText(file);
        },
        resetLocalData() {
            bus.emit(
                'initSpeedbump',
                () => {
                    this.$store.commit('resetLocalLibrary');
                    this.shareUrl = '';
                    this.shown = false;
                },
                {
                    title: 'Reset local data',
                    body: 'This will erase your local LighterPack data for this browser. This cannot be undone. Export JSON first if you want a backup.',
                    confirm: 'Reset',
                    cancel: 'Cancel',
                },
            );
        },
    },
};
</script>

