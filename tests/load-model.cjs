const { readFileSync } = require('node:fs');
const vm = require('node:vm');

// 브라우저가 실제로 받는 빌드 결과물을 그대로 불러온다.
module.exports = vm.runInThisContext(
  `(() => { ${readFileSync(`${__dirname}/../timetable-model.js`, 'utf8')}; return TileTimetable; })()`
);
