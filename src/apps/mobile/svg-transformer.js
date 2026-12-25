const upstream = require('@expo/metro-config/babel-transformer');

exports.transform = (input) => {
  if (!input.filename.endsWith('.svg')) return upstream.transform(input);
  return upstream.transform({ ...input, src: 'module.exports = ' + JSON.stringify(input.src) + ';' });
};
