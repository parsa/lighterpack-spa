import { MgToWeight } from '../utils/weight';

function formatNumber(value, { minimumFractionDigits = 0, maximumFractionDigits = 2 } = {}) {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat(undefined, {
    useGrouping: true,
    minimumFractionDigits,
    maximumFractionDigits,
  }).format(num);
}

const utilsMixin = {
  methods: {
    displayWeight(mg, unit) {
      const weight = MgToWeight(mg, unit);
      return formatNumber(weight, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    },
    displayPrice(price, symbol) {
      if (typeof price === 'number' && Number.isFinite(price)) {
        return `${symbol}${formatNumber(price, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      }
      return `${symbol}0.00`;
    },
  },
};

export default utilsMixin;

