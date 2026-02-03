export function getElementIndex(node) {
  let index = 0;
  // eslint-disable-next-line no-param-reassign
  while ((node = node.previousElementSibling)) {
    index += 1;
  }
  return index;
}

export function arrayMove(inputArray, oldIndex, newIndex) {
  const array = inputArray.slice();
  const element = array[oldIndex];
  array.splice(oldIndex, 1);
  array.splice(newIndex, 0, element);
  return array;
}

