type DeliveryProps = {
  title:string
  name:string
  options:{id:string;name:string;amount?:number}[]
  selected:string[]
  disabled:boolean
  money:(amount:number)=>string
  onSelect:(id:string)=>void
}

export function CheckoutShipping({title, name, options, selected, disabled, money, onSelect}:DeliveryProps) {
  return <fieldset id={name} disabled={disabled} className="min-w-0 space-y-2">
    <legend className="mb-2 text-sm font-medium">{title}</legend>
    {options.map(option=><label key={option.id} className="flex items-center gap-3 rounded-md border p-3 text-sm has-checked:border-foreground has-enabled:cursor-pointer">
      <input type="radio" name={name} value={option.id} checked={selected.includes(option.id)} className="accent-foreground" onChange={()=>onSelect(option.id)}/>
      <span className="min-w-0 flex-1 wrap-anywhere">{option.name}</span>
      <span className="max-w-1/2 text-right tabular-nums">{option.amount==null?"Calculated on selection":money(option.amount)}</span>
    </label>)}
  </fieldset>
}
