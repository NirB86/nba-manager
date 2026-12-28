import { Segmented } from './components';
import { TEXT_SIZES, setTextSize, useTextSize, type TextSize } from './text-size';

/** Normal / Large / Extra large: scales the whole game on this device. */
export function TextSizeControl() {
  const size = useTextSize();
  return <Segmented<TextSize> name="Text size" value={size} onChange={setTextSize} options={TEXT_SIZES.map((s) => ({ value: s.value, label: s.label }))} />;
}
