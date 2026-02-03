import { createStore } from 'vuex';
import debounce from 'lodash/debounce';

import { bus } from '../bus';
import { Library } from '../dataTypes';
import { arrayMove } from '../utils/dom';
import { WeightToMg } from '../utils/weight';

const saveInterval = 10000;

const store = createStore({
  state: {
    library: false,
    isSaving: false,
    saveType: null,
    lastSaveData: null,
    globalAlerts: [],
  },
  getters: {
    activeList(state) {
      return state.library.getListById(state.library.defaultListId);
    },
  },
  mutations: {
    setSaveType(state, saveType) {
      state.saveType = saveType;
    },
    setLastSaveData(state, lastSaveData) {
      state.lastSaveData = lastSaveData;
    },
    setIsSaving(state, isSaving) {
      state.isSaving = isSaving;
    },
    loadLibraryData(state, libraryData) {
      const library = new Library();
      try {
        const parsed = typeof libraryData === 'string' ? JSON.parse(libraryData) : libraryData;
        library.load(parsed);
      } catch (err) {
        state.globalAlerts.push({ message: 'An error occurred while loading your data.' });
      }
      // Always fall back to a fresh library instance if parsing/loading fails.
      state.library = library;
      state.lastSaveData = JSON.stringify(library.save());
    },
    clearLibraryData(state) {
      state.library = false;
    },
    resetLocalLibrary(state) {
      const library = new Library();
      state.library = library;
      state.lastSaveData = JSON.stringify(library.save());
      state.saveType = 'local';
      try {
        localStorage.library = state.lastSaveData;
      } catch (err) {
        state.globalAlerts.push({ message: 'Unable to save to local storage (browser storage may be full).' });
      }
    },
    persistLibraryToLocalStorage(state) {
      if (!state.library) return;
      const saveData = JSON.stringify(state.library.save());
      state.lastSaveData = saveData;
      try {
        localStorage.library = saveData;
      } catch (err) {
        state.globalAlerts.push({ message: 'Unable to save to local storage (browser storage may be full).' });
      }
    },
    toggleSidebar(state) {
      state.library.showSidebar = !state.library.showSidebar;
    },
    setDefaultList(state, list) {
      state.library.defaultListId = list.id;
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    setTotalUnit(state, unit) {
      state.library.totalUnit = unit;
    },
    toggleOptionalField(state, optionalField) {
      state.library.optionalFields[optionalField] = !state.library.optionalFields[optionalField];
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    updateCurrencySymbol(state, currencySymbol) {
      state.library.currencySymbol = currencySymbol;
    },
    newItem(state, { category, _isNew }) {
      state.library.newItem({ category, _isNew });
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    newCategory(state, list) {
      const category = state.library.newCategory({ list, _isNew: true });
      state.library.newItem({ category });
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    newList(state) {
      const list = state.library.newList();
      const category = state.library.newCategory({ list });
      state.library.newItem({ category });
      list.calculateTotals();
      state.library.defaultListId = list.id;
    },
    removeItem(state, item) {
      state.library.removeItem(item.id);
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    removeCategory(state, category) {
      state.library.removeCategory(category.id);
    },
    removeList(state, list) {
      state.library.removeList(list.id);
    },
    reorderList(state, args) {
      state.library.lists = arrayMove(state.library.lists, args.before, args.after);
    },
    reorderCategory(state, args) {
      const list = state.library.getListById(args.list.id);
      list.categoryIds = arrayMove(list.categoryIds, args.before, args.after);
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    reorderItem(state, args) {
      const item = state.library.getItemById(args.itemId);
      const dropCategory = state.library.getCategoryById(args.categoryId);
      const list = state.library.getListById(args.list.id);
      const originalCategory = state.library.findCategoryWithItemById(item.id, list.id);
      const oldCategoryItem = originalCategory.getCategoryItemById(item.id);
      const oldIndex = originalCategory.categoryItems.indexOf(oldCategoryItem);

      if (originalCategory === dropCategory) {
        dropCategory.categoryItems = arrayMove(dropCategory.categoryItems, oldIndex, args.dropIndex);
      } else {
        originalCategory.categoryItems.splice(oldIndex, 1);
        dropCategory.categoryItems.splice(args.dropIndex, 0, oldCategoryItem);
      }
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    addItemToCategory(state, args) {
      const item = state.library.getItemById(args.itemId);
      const dropCategory = state.library.getCategoryById(args.categoryId);

      if (item && dropCategory) {
        dropCategory.addItem({ itemId: item.id });
        const categoryItem = dropCategory.getCategoryItemById(item.id);
        const categoryItemIndex = dropCategory.categoryItems.indexOf(categoryItem);
        if (categoryItem && categoryItemIndex !== -1) {
          dropCategory.categoryItems = arrayMove(dropCategory.categoryItems, categoryItemIndex, args.dropIndex);
        }
        state.library.getListById(state.library.defaultListId).calculateTotals();
      }
    },
    updateListName(state, updatedList) {
      const list = state.library.getListById(updatedList.id);
      list.name = updatedList.name;
    },
    updateListDescription(state, updatedList) {
      const list = state.library.getListById(updatedList.id);
      list.description = updatedList.description;
    },
    updateCategoryName(state, updatedCategory) {
      const category = state.library.getCategoryById(updatedCategory.id);
      category.name = updatedCategory.name;
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    updateCategoryColor(state, updatedCategory) {
      const category = state.library.getCategoryById(updatedCategory.id);
      category.color = updatedCategory.color;
    },
    updateItem(state, item) {
      state.library.updateItem(item);
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    updateItemLink(state, args) {
      const item = state.library.getItemById(args.item.id);
      item.url = args.url;
    },
    updateItemImageUrl(state, args) {
      const item = state.library.getItemById(args.item.id);
      item.imageUrl = args.imageUrl;
      item.image = '';
      state.library.optionalFields.images = true;
      bus.emit('optionalFieldChanged');
    },
    updateItemImage(state, args) {
      const item = state.library.getItemById(args.item.id);
      item.image = args.image;
      state.library.optionalFields.images = true;
      bus.emit('optionalFieldChanged');
    },
    updateItemUnit(state, unit) {
      state.library.itemUnit = unit;
    },
    removeItemImage(state, updateItem) {
      const item = state.library.getItemById(updateItem.id);
      item.image = '';
      item.imageUrl = '';
    },
    updateCategoryItem(state, args) {
      args.category.updateCategoryItem(args.categoryItem);
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    removeItemFromCategory(state, args) {
      args.category.removeItem(args.itemId);
      state.library.getListById(state.library.defaultListId).calculateTotals();
    },
    copyList(state, listId) {
      const copiedList = state.library.copyList(listId);
      state.library.defaultListId = copiedList.id;
    },
    importCSV(state, importData) {
      const list = state.library.newList({});
      let category;
      const newCategories = {};
      let item;
      let categoryItem;

      list.name = importData.name;

      for (const i in importData.data) {
        const row = importData.data[i];
        if (newCategories[row.category]) {
          category = newCategories[row.category];
        } else {
          category = state.library.newCategory({ list });
          newCategories[row.category] = category;
        }

        item = state.library.newItem({ category, _isNew: false });
        categoryItem = category.getCategoryItemById(item.id);

        item.name = row.name;
        item.description = row.description;
        categoryItem.qty = parseFloat(row.qty);
        item.weight = WeightToMg(parseFloat(row.weight), row.unit);
        item.authorUnit = row.unit;
        category.name = row.category;
      }
      list.calculateTotals();
      state.library.defaultListId = list.id;
    },
  },
  actions: {
    init(context) {
      if (localStorage.library) {
        context.commit('loadLibraryData', localStorage.library);
      } else {
        const library = new Library();
        context.commit('loadLibraryData', JSON.stringify(library.save()));
      }
      context.commit('setSaveType', 'local');
      return Promise.resolve();
    },
  },
  plugins: [
    function save(storeInstance) {
      storeInstance.subscribe(
        debounce((_mutation, state) => {
          const ignore = ['setIsSaving', 'setSaveType', 'setLastSaveData', 'loadLibraryData', 'clearLibraryData'];
          if (!state.library || ignore.indexOf(_mutation.type) > -1) {
            return;
          }
          if (state.saveType !== 'local') {
            return;
          }
          const saveData = JSON.stringify(state.library.save());

          if (saveData === state.lastSaveData) {
            return;
          }

          storeInstance.commit('setLastSaveData', saveData);

          try {
            localStorage.library = saveData;
          } catch (err) {
            state.globalAlerts.push({ message: 'Unable to save to local storage (browser storage may be full).' });
          }
        }, saveInterval, { maxWait: saveInterval * 3 }),
      );
    },
  ],
});

export default store;

