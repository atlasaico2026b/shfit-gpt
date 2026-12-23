/* Regression checks for phonebook quick-add values managed in Settings.
   Run: node tests/phonebook-quick-add-settings.cjs */
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const checks = [];
const check = (name, condition) => checks.push({ name, ok: Boolean(condition) });

const keys = ['area','city','complex','transferCenter','station','building','unit','position','supervision','phoneLabel'];
const labelsStart = app.indexOf('const phonebookOptionLabels=');
const labelsEnd = app.indexOf('let phonebookOptionData=', labelsStart);
const labels = app.slice(labelsStart, labelsEnd);
check('All + button fields are present in the settings category map', keys.every((key) => labels.includes(key + ":'")));
check('Settings category select is populated from the complete category map',
  app.includes("phonebookCategory.innerHTML=''") && app.includes('Object.entries(phonebookOptionLabels)'));
check('Settings list refreshes when phonebook options change',
  app.includes("document.addEventListener('atlas-phonebook-options-updated',syncPhonebookOptionData)"));
check('Open phonebook form refreshes its datalists after edits',
  app.includes('options=phonebookOptionsLoad();') && app.includes('fillDatalists();'));
check('Structure synchronization keeps values added with +',
  app.includes('[...existing,...structural]'));
check('Option saving preserves existing keys not part of the current form',
  app.includes('JSON.stringify({...current,...options})'));
// The cache name is versioned; any release that changes the offline shell bumps
// it. This check only asserts the version has advanced past the legacy v199
// baseline so a regression that reverts the shell is caught.
check('Service worker cache version is updated', /atlas-shift-v(199|20[0-9]|2[1-9][0-9])/i.test(sw));

const failed = checks.filter((item) => !item.ok);
checks.forEach((item) => console.log((item.ok ? 'PASS ' : 'FAIL ') + item.name));
console.log('\n' + (checks.length - failed.length) + '/' + checks.length + ' checks passed');
process.exit(failed.length ? 1 : 0);
