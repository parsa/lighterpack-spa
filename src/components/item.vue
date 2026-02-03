<style lang="scss">

.lpItem {
    &:hover,
    &.ui-sortable-helper {
        background: #fff;

        .lpRemove,
        .lpWorn,
        .lpConsumable,
        .lpCamera,
        .lpLink,
        .lpHandle,
        .lpArrows,
        .lpStar {
            visibility: visible;
        }
    }

    input,
    select {
        padding: 3px;
    }
}

.lpArrows {
    display: inline-block;
    height: 14px;
    position: relative;
    visibility: hidden;
    width: 10px;

    .lpUp,
    .lpDown {
        cursor: pointer;
        left: 0;
        margin: 2px;
        opacity: 0.5;
        position: absolute;
        top: 0;

        &:hover {
            opacity: 1;
        }
    }

    .lpDown {
        top: 11px;
    }
}
</style>

<template>
    <li :id="item.id" :class="'lpItem '+ item.classes">
        <span class="lpHandleCell">
            <div class="lpItemHandle lpHandle" title="Reorder this item" />
        </span>
        <span v-if="library.optionalFields['images']" class="lpImageCell">
            <img v-if="thumbnailImage" class="lpItemImage" :src="thumbnailImage" @click="viewItemImage()">
        </span>
        <input v-model="item.name" v-focus-on-create="categoryItem._isNew" type="text" class="lpName lpSilent" placeholder="Name" @input="saveItem">
        <input v-model="item.description" type="text" class="lpDescription lpSilent" placeholder="Description" @input="saveItem">
        <span class="lpActionsCell">
            <i class="lpSprite lpCamera" title="Upload a photo or use a photo from the web" @click="updateItemImage" />
            <i class="lpSprite lpLink" :class="{lpActive: item.url}" title="Add a link for this item" @click="updateItemLink" />
            <i v-if="library.optionalFields['worn']" class="lpSprite lpWorn" :class="{lpActive: categoryItem.worn}" title="Mark this item as worn" @click="toggleWorn" />
            <i v-if="library.optionalFields['consumable']" class="lpSprite lpConsumable" :class="{lpActive: categoryItem.consumable}" title="Mark this item as a consumable" @click="toggleConsumable" />
            <i :class="'lpSprite lpStar lpStar' + categoryItem.star" title="Star this item" @click="cycleStar" />
        </span>
        <span v-if="library.optionalFields['price']" class="lpPriceCell">
            <input v-model="displayPriceInput" v-empty-if-zero type="text" :class="{lpPrice: true, lpNumber: true, lpSilent: true, lpSilentError: priceError}" @input="savePrice" @keydown.up="incrementPrice($event)" @keydown.down="decrementPrice($event)" @blur="setDisplayPrice">
        </span>
        <span class="lpWeightCell lpNumber">
            <input v-model="displayWeightInput" v-empty-if-zero type="text" :class="{lpWeight: true, lpNumber: true, lpSilent: true, lpSilentError: weightError}" @input="saveWeight" @keydown.up="incrementWeight($event)" @keydown.down="decrementWeight($event)">
            <unitSelect :unit="item.authorUnit" :on-change="setUnit" />
        </span>
        <span class="lpQtyCell">
            <input v-model="displayQty" type="text" :class="{lpQty: true, lpNumber: true, lpSilent: true, lpSilentError: qtyError}" @input="saveQty" @keydown.up="incrementQty($event)" @keydown.down="decrementQty($event)">
            <span class="lpArrows">
                <span class="lpSprite lpUp" @click="incrementQty($event)" />
                <span class="lpSprite lpDown" @click="decrementQty($event)" />
            </span>
        </span>
        <span class="lpRemoveCell">
            <a class="lpRemove lpRemoveItem" title="Remove this item" @click="removeItem"><i class="lpSprite lpSpriteRemove" /></a>
        </span>
    </li>
</template>

<script>
import unitSelect from './unit-select.vue';

import utilsMixin from '../mixins/utils-mixin.js';
import { MgToWeight, WeightToMg } from '../utils/weight';
import { bus } from '../bus';

export default {
    name: 'Item',
    components: {
        unitSelect,
    },
    mixins: [utilsMixin],
    props: ['category', 'itemContainer'],
    data() {
        return {
            displayWeightInput: 0,
            displayPriceInput: 0,
            displayQty: 0,
            weightError: false,
            priceError: false,
            qtyError: false,
            numStars: 4,
        };
    },
    computed: {
        library() {
            return this.$store.state.library;
        },
        item() {
            return Object.assign({}, this.itemContainer.item);
        },
        categoryItem() {
            return Object.assign({}, this.itemContainer.categoryItem);
        },
        thumbnailImage() {
            if (this.item.image) {
                return `https://i.imgur.com/${this.item.image}s.jpg`;
            }
            if (this.item.imageUrl) {
                return this.item.imageUrl;
            }
            return '';
        },
        fullImage() {
            if (this.item.image) {
                return `https://i.imgur.com/${this.item.image}l.jpg`;
            }
            if (this.item.imageUrl) {
                return this.item.imageUrl;
            }
            return '';
        },
    },
    watch: {
        item() {
            this.setDisplayWeight();
            this.setDisplayPrice();
        },
        categoryItem() {
            this.setDisplayQty();
        },
    },
    beforeMount() {
        this.setDisplayWeight();
        this.setDisplayPrice();
        this.setDisplayQty();
    },
    methods: {
        saveItem(item = this.item) {
            this.$store.commit('updateItem', item);
        },
        saveCategoryItem() {
            this.$store.commit('updateCategoryItem', { category: this.category, categoryItem: this.categoryItem });
        },
        setUnit(unit) {
            const item = this.item;
            if (item.authorUnit === unit) return;

            // Keep the stored weight (mg) the same and just change how it is displayed/edited.
            // This converts the *number* in the UI when switching units (e.g. 28 oz → 793.79 g),
            // instead of re-interpreting the same digits as a new unit.
            item.authorUnit = unit;
            this.$store.commit('updateItemUnit', unit);

            // If the user previously entered an invalid weight, switching units should snap
            // back to the last valid stored weight.
            this.weightError = false;
            this.displayWeightInput = MgToWeight(item.weight, item.authorUnit);

            this.saveItem(item);
        },
        savePrice() {
            const priceFloat = parseFloat(this.displayPriceInput, 10);

            if (!Number.isNaN(priceFloat)) {
                this.item.price = Math.round(priceFloat * 100) / 100;
                this.saveItem();
                this.priceError = false;
            } else {
                this.priceError = true;
            }
        },
        saveQty() {
            const qtyFloat = parseFloat(this.displayQty, 10);

            if (!Number.isNaN(qtyFloat)) {
                this.categoryItem.qty = qtyFloat;
                this.saveCategoryItem();
                this.qtyError = false;
            } else {
                this.qtyError = true;
            }
        },
        saveWeight() {
            const weightFloat = parseFloat(this.displayWeightInput, 10);

            if (!Number.isNaN(weightFloat)) {
                this.item.weight = WeightToMg(weightFloat, this.item.authorUnit);
                this.saveItem();
                this.weightError = false;
            } else {
                this.weightError = true;
            }
        },
        setDisplayPrice() {
            if (!this.priceError) {
                this.displayPriceInput = this.item.price.toFixed(2);
            }
        },
        setDisplayQty() {
            if (!this.qtyError) {
                this.displayQty = this.categoryItem.qty;
            }
        },
        setDisplayWeight() {
            this.displayWeightInput = MgToWeight(this.item.weight, this.item.authorUnit);
        },
        updateItemLink() {
            bus.emit('updateItemLink', this.item);
        },
        updateItemImage() {
            bus.emit('updateItemImage', this.item);
        },
        viewItemImage() {
            bus.emit('viewItemImage', this.fullImage);
        },
        toggleWorn() {
            if (this.categoryItem.consumable) {
                return;
            }
            this.categoryItem.worn = !this.categoryItem.worn;
            this.saveCategoryItem();
        },
        toggleConsumable() {
            if (this.categoryItem.worn) {
                return;
            }
            this.categoryItem.consumable = !this.categoryItem.consumable;
            this.saveCategoryItem();
        },
        cycleStar() {
            if (!this.categoryItem.star) {
                this.categoryItem.star = 0;
            }
            this.categoryItem.star = (this.categoryItem.star + 1) % this.numStars;
            this.saveCategoryItem();
        },
        incrementPrice(evt) {
            evt.stopImmediatePropagation();

            if (this.priceError) {
                return;
            }

            this.item.price = this.item.price + 1;

            this.saveItem();
            this.setDisplayPrice();
        },
        decrementPrice(evt) {
            evt.stopImmediatePropagation();

            if (this.priceError) {
                return;
            }

            this.item.price = this.item.price - 1;

            if (this.item.price < 0) {
                this.item.price = 0;
            }

            this.saveItem();
            this.setDisplayPrice();
        },
        incrementQty(evt) {
            evt.stopImmediatePropagation();

            if (this.qtyError) {
                return;
            }

            this.categoryItem.qty = this.categoryItem.qty + 1;
            this.saveCategoryItem();
        },
        decrementQty(evt) {
            evt.stopImmediatePropagation();

            if (this.qtyError) {
                return;
            }

            this.categoryItem.qty = this.categoryItem.qty - 1;

            if (this.categoryItem.qty < 0) {
                this.categoryItem.qty = 0;
            }

            this.saveCategoryItem();
        },
        incrementWeight(evt) {
            evt.stopImmediatePropagation();

            if (this.weightError) {
                return;
            }

            const newWeight = MgToWeight(this.item.weight, this.item.authorUnit) + 1;
            this.item.weight = WeightToMg(newWeight, this.item.authorUnit);

            this.saveItem();
        },
        decrementWeight(evt) {
            evt.stopImmediatePropagation();

            if (this.weightError) {
                return;
            }

            const newWeight = MgToWeight(this.item.weight, this.item.authorUnit) - 1;
            this.item.weight = WeightToMg(newWeight, this.item.authorUnit);

            if (this.item.weight < 0) {
                this.item.weight = 0;
            }

            this.saveItem();
        },
        removeItem() {
            this.$store.commit('removeItemFromCategory', { itemId: this.item.id, category: this.category });
        },
    },
};
</script>

