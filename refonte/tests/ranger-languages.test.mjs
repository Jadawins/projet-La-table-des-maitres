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
const fixture=level=>classFixture(c,'rodeur',level,'rodeur_chasseur',{startingLanguages:['elfique','nain']});

test('Rôdeur 2 : deux langues à sélectionner dans les listes courantes et rares',()=>{
  const state=fixture(2);
  delete state.classChoices.rangerLanguages;
  assert.equal(classChoiceSpecs(fixture(1),c).some(s=>s.key==='rangerLanguages'),false);
  const spec=classChoiceSpecs(state,c).find(s=>s.key==='rangerLanguages');
  assert.equal(spec.count,2);
  assert.equal(spec.kind,undefined);
  const names=spec.options.map(option=>option.nom);
  for(const name of ['Draconique','Abyssal','Céleste','Druidique','Infernal','Primordial','Profond','Sylvestre','Commun des profondeurs'])
    assert.ok(names.includes(name),name);
  for(const name of ['Commun','Elfique','Nain'])assert.equal(names.includes(name),false,name);
  state.classChoices.rangerLanguages=['Abyssal'];
  assert.ok(classChoiceErrors(state,c).some(error=>error.startsWith('Langues d’Éclaireur naturel')));
  state.classChoices.rangerLanguages=['Abyssal','Sylvestre'];
  assert.deepEqual(classChoiceErrors(state,c),[]);
});

test('Les langues du rôdeur apparaissent dans la fiche, la sauvegarde et le PDF',()=>{
  const state=fixture(2);
  state.classChoices.rangerLanguages=['Abyssal','Sylvestre'];
  const saved=validateSavedCharacter(characterSnapshot(state),c);
  assert.equal(saved.status,'ready');
  assert.deepEqual(saved.character.classChoices.rangerLanguages,['Abyssal','Sylvestre']);
  const names=knownLanguages(saved.character,sheetModel(saved.character,c));
  assert.deepEqual(names,['Commun','Elfique','Nain','Abyssal','Sylvestre']);
  assert.equal(pdfValues(saved.character,c).text.languages,names.join(', '));
});

test('Anciennes saisies libres conservées à la réouverture et à la montée de niveau',()=>{
  const state=fixture(2);
  state.classChoices.rangerLanguages=['  céleste  ','Langue des montagnes'];
  const saved=validateSavedCharacter(characterSnapshot(state),c);
  assert.equal(saved.status,'ready');
  assert.deepEqual(saved.character.classChoices.rangerLanguages,state.classChoices.rangerLanguages);
  const spec=classChoiceSpecs(saved.character,c).find(s=>s.key==='rangerLanguages');
  assert.deepEqual(spec.options.find(o=>o.id==='  céleste  '),{id:'  céleste  ',nom:'Céleste'});
  assert.ok(spec.options.some(o=>o.id==='Langue des montagnes'));
  const {candidate}=beginAdvancement(saved.character,c);
  assert.deepEqual(candidate.classChoices.rangerLanguages,state.classChoices.rangerLanguages);
  assert.deepEqual(sheetModel(state,c).classEffects.languages,state.classChoices.rangerLanguages);
});

test('Deux graphies de la même langue restent refusées',()=>{
  const state=fixture(2);
  state.classChoices.rangerLanguages=['Céleste','celeste'];
  assert.ok(classChoiceErrors(state,c).some(error=>error.startsWith('Langues d’Éclaireur naturel')));
});
