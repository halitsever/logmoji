/**
 * Returns current date-time in the specified format enclosed with brackets. `unix` is in seconds.
 *
 * @param {'iso'|'locale'|'unix'} [format='iso']
 * @returns {string}
 */
const formatDate = (format = "iso") => {
  const now = new Date();
  const formats = {
    iso: () => now.toISOString(),
    locale: () => now.toLocaleString(),
    unix: () => String(Math.floor(now.getTime() / 1000)),
  };
  const fn = Object.hasOwn(formats, format) ? formats[format] : formats.iso;
  return `[${fn()}]`;
};

module.exports = formatDate;
