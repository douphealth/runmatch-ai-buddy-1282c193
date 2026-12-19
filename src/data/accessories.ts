import { GEAR } from '../lib/gear-catalog';
export const accessories = GEAR.filter(item => ['balega-hidden-comfort','body-glide','flipbelt-classic'].includes(item.id));
