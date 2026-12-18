import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildCatalogue} from '../catalogue.mjs';
import {classFixture} from '../audit/class-fixtures.mjs';
import {classChoiceSpecs,classChoiceErrors} from '../maquette/class-profiles.mjs';
import {knownLanguages} from '../maquette/language-rules.mjs';
import {sheetModel} from '../maquette/sheet-model.mjs';
import {characterSnapshot,validateSavedCharacter} from '../maquette/character-storage.mjs';
import {beginAdvancement} from '../maquette/character-advancement.mjs';
import {pdfValues} from '../maquette/character-pdf.mjs';

const c=buildCatalogue(JSON.parse(await readFile(new URL('./fixtures/rules-2024.json',import.meta.url))));
const fixture=()=>classFixture(c,'roublard',1,'',{startingLanguages:['elfique','nain']});

test('Roublard 1 : une langue au choix dans une liste et jargon accordé automatiquement',()=>{
  const state=fixture();
  delete state.classChoices.rogueLanguages;
  const spec=classChoiceSpecs(state,c).find(s=>s.key==='rogueLanguages');
  assert.equal(spec.count,1);
  assert.equal(spec.kind,undefined);
  const names=spec.options.map(option=>option.nom);
  for(const name of ['Draconique','Abyssal','Céleste','Druidique','Sylvestre'])assert.ok(names.includes(name),name);
  for(const name of ['Commun','Elfique','Nain','Argot des voleurs'])assert.equal(names.includes(name),false,name);
  assert.ok(classChoiceErrors(state,c).some(error=>error.startsWith('Votre langue supplémentaire')));
  state.classChoices.rogueLanguages=['Sylvestre'];
  assert.deepEqual(classChoiceErrors(state,c),[]);
  assert.deepEqual(knownLanguages(state,sheetModel(state,c)),['Commun','Elfique','Nain','Jargon des voleurs','Sylvestre']);
});

test('Langue de roublard : sauvegarde, PDF et passage au niveau suivant',()=>{
  const state=fixture();
  state.classChoices.rogueLanguages=['Abyssal'];
  const saved=validateSavedCharacter(characterSnapshot(state),c);
  assert.equal(saved.status,'ready');
  assert.equal(pdfValues(saved.character,c).text.languages,'Commun, Elfique, Nain, Jargon des voleurs, Abyssal');
  const {candidate}=beginAdvancement(saved.character,c);
  assert.deepEqual(candidate.classChoices.rogueLanguages,['Abyssal']);
});

test('Roublard existant : graphies et langues libres conservées',()=>{
  for(const value of ['  céleste  ','Langue des montagnes','Jargon des voleurs']) {
    const state=fixture();
    state.classChoices.rogueLanguages=[value];
    const saved=validateSavedCharacter(characterSnapshot(state),c);
    assert.equal(saved.status,'ready');
    assert.deepEqual(saved.character.classChoices.rogueLanguages,[value]);
    const spec=classChoiceSpecs(state,c).find(s=>s.key==='rogueLanguages');
    assert.ok(spec.options.some(option=>option.id===value));
  }
});

test('Les langues automatiques du druide sont présentes dès le niveau 1',()=>{
  const state=classFixture(c,'druide',1,'',{startingLanguages:['elfique','nain']});
  assert.ok(knownLanguages(state,sheetModel(state,c)).includes('Druidique'));
  assert.equal(classChoiceSpecs(state,c).some(spec=>/Languages$/.test(spec.key)),false);
});

test('Douze classes et 48 sous-classes : tous les choix de langues proposent des options',()=>{
  const found=new Set();
  let subclasses=0;
  for(const cls of c.classes)for(const sub of c.subclasses.filter(row=>row.classe_parente===cls.id)) {
    subclasses++;
    const state=classFixture(c,cls.id,20,sub.id);
    for(const level of [1,2,3,6,10,14,17,20]) {
      for(const spec of classChoiceSpecs({...state,level},c).filter(spec=>/Languages$/.test(spec.key))) {
        found.add(cls.id+':'+spec.key);
        assert.ok(spec.options.length>=spec.count);
        assert.equal(spec.kind,undefined);
      }
    }
  }
  assert.equal(c.classes.length,12);
  assert.equal(subclasses,48);
  assert.deepEqual([...found].sort(),['rodeur:rangerLanguages','roublard:rogueLanguages']);
});
