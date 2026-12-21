/**
 * Class names for admin tables: a normal table from the md breakpoint up, and one
 * card per row on phones, where a wide table could only be scrolled sideways.
 * Rows are rendered once, so screen readers and tests see the same content.
 */
export const responsiveTable = {
  wrap: 'relative overflow-x-auto rounded-2xl border border-navy-100 bg-white shadow-[0_1px_2px_rgba(11,26,44,0.04)] max-md:overflow-visible max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:shadow-none',
  table: 'w-full text-left text-sm max-md:block',
  head: 'border-b border-navy-100 bg-sand-50 text-xs font-medium text-navy-500 max-md:sr-only',
  body: 'divide-y divide-navy-50 max-md:block max-md:space-y-3 max-md:divide-y-0',
  row: 'transition-colors hover:bg-sand-50/70 max-md:flex max-md:flex-wrap max-md:items-center max-md:gap-x-4 max-md:gap-y-2 max-md:rounded-2xl max-md:border max-md:border-navy-100 max-md:bg-white max-md:p-4 max-md:hover:bg-white',
  /** A cell that takes a full line of the card on phones. */
  cell: 'px-4 py-3 max-md:block max-md:w-full max-md:p-0',
  /** A cell that sits next to its neighbours on the last line of the card on phones. */
  inline: 'px-4 py-3 max-md:block max-md:p-0 max-md:text-left',
}
