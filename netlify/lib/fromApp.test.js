const test = require('node:test');
const assert = require('node:assert/strict');
const { toWebsiteDog, toReply } = require('./fromApp');

const NOW = new Date('2026-12-15T12:00:00Z');
const dog = (over = {}) => ({
  id: 'uuid-1',
  listingNumber: '33',
  name: 'Biscuit',
  sex: 'FEMALE',
  color: 'Black/White',
  breed: 'Labrador Retriever',
  altered: true,
  publicBio: 'A good dog.',
  photoUrls: ['https://m/1.jpg', 'https://m/2.jpg'],
  videos: [],
  dateOfBirth: '2019-06-15T00:00:00.000Z',
  intakeDate: '2026-01-02T00:00:00.000Z',
  weightLbs: 65,
  inFoster: false,
  needsFoster: true,
  publicAttributes: [],
  goodWithDogs: 'YES',
  goodWithMaleDogs: 'UNKNOWN',
  goodWithFemaleDogs: 'UNKNOWN',
  goodWithCats: 'UNKNOWN',
  goodWithKids: 'YES',
  kidsAge: null,
  region: 'WA',
  ...over,
});
const names = (over) => toWebsiteDog(dog(over), NOW).Attributes.map((a) => a.AttributeName);

test('translates a dog into the fields the page reads', () => {
  const out = toWebsiteDog(dog(), NOW);
  assert.equal(out.ID, '33');
  assert.equal(out['Internal-ID'], '33');
  assert.equal(out.Type, 'Dog');
  assert.equal(out.Name, 'Biscuit');
  assert.equal(out.Sex, 'Female');
  assert.equal(out.Age, 90);
  assert.equal(out.DOBUnixTime, 1560556800);
  assert.equal(out.LastIntakeUnixTime, 1767312000);
  assert.equal(out.CurrentWeightPounds, '65');
  assert.equal(out.Altered, 'Yes');
  assert.equal(out.Description, 'A good dog.');
  assert.equal(out.CoverPhoto, 'https://m/1.jpg');
  assert.deepEqual(out.Photos, ['https://m/1.jpg', 'https://m/2.jpg']);
  assert.deepEqual(out.Videos, []);
  assert.equal(out.InFoster, false);
  assert.equal(out.needsFoster, true);
});

test('sends no foster names, fee or state', () => {
  const out = toWebsiteDog(dog(), NOW);
  for (const key of ['AssociatedPerson', 'AdoptionFeeGroup', 'CurrentLocation']) assert.equal(key in out, false);
});

test('gives no age without a date of birth', () => {
  const out = toWebsiteDog(dog({ dateOfBirth: null, intakeDate: null, weightLbs: null, sex: null }), NOW);
  assert.equal(out.Age, null);
  assert.equal(out.DOBUnixTime, null);
  assert.equal(out.LastIntakeUnixTime, null);
  assert.equal(out.CurrentWeightPounds, null);
  assert.equal(out.Sex, null);
});

test('uses the app id for a dog added in the app', () => {
  assert.equal(toWebsiteDog(dog({ listingNumber: null }), NOW).ID, 'uuid-1');
});

test("sends the app's own id beside the listing number, so an Apply link can say which dog", () => {
  assert.equal(toWebsiteDog(dog(), NOW).AppId, 'uuid-1');
  assert.equal(toWebsiteDog(dog({ listingNumber: null }), NOW).AppId, 'uuid-1');
});

test('names compatibility the way the page looks for it', () => {
  assert.deepEqual(names({ goodWithDogs: 'NO', goodWithFemaleDogs: 'NO' }), ['Not Good with Dogs']);
  assert.deepEqual(names({ goodWithFemaleDogs: 'NO' }), ['male dog home preferred']);
  assert.deepEqual(names({ goodWithMaleDogs: 'NO' }), ['female dog home preferred']);
  assert.deepEqual(names({ goodWithCats: 'YES' }), ['Good with Cats']);
  assert.deepEqual(names({ goodWithCats: 'NO' }), ['Not Good with Cats']);
  assert.deepEqual(names({ goodWithKids: 'NO', kidsAge: 'OLDER_ONLY' }), ['not good with kids']);
  assert.deepEqual(names({ kidsAge: 'OLDER_ONLY' }), ['Older-child home preferred']);
});

test("keeps the dog's other tiles and drops ones that repeat a compatibility answer", () => {
  assert.deepEqual(
    names({ goodWithCats: 'NO', publicAttributes: ['Athletic', 'Good with Cats', 'Good with Dogs', 'Adult-Only Home Preferred'] }),
    ['Athletic', 'Adult-Only Home Preferred', 'Not Good with Cats'],
  );
  assert.equal(toWebsiteDog(dog({ publicAttributes: ['Athletic'] }), NOW).Attributes[0].Publish, 'Yes');
});

test('counts the dogs the way the old reply did', () => {
  const reply = toReply([dog(), dog({ id: 'b', needsFoster: false })], NOW);
  assert.equal(reply.success, true);
  assert.equal(reply.count, 2);
  assert.deepEqual(reply.stats, { total: 2, needsFoster: 1, inFoster: 1 });
});

test('joins a mixed breed and two coat colors the way the page splits them', () => {
  const out = toWebsiteDog(dog({ breedSecondary: 'Poodle', colorSecondary: 'Brown', color: 'White' }), NOW);
  assert.equal(out.Breed, 'Labrador Retriever/Poodle');
  assert.equal(out.Color, 'White/Brown');
  assert.equal(toWebsiteDog(dog({ color: null }), NOW).Color, null);
});

test('never drops a warning tile the dog carries', () => {
  assert.deepEqual(names({ publicAttributes: ['Male Dog Home Preferred'] }), ['Male Dog Home Preferred']);
  assert.deepEqual(names({ goodWithCats: 'YES', publicAttributes: ['Not Good with Cats'] }), ['Not Good with Cats', 'Good with Cats']);
  assert.deepEqual(names({ goodWithCats: 'NO', publicAttributes: ['Not Good with Cats'] }), ['Not Good with Cats']);
});

test('marks a training graduate the way the page looks for it', () => {
  const tiles = { trainingGrad: true, publicAttributes: ['Professional training graduate', 'Athletic'] };
  assert.deepEqual(names(tiles), ['Athletic', 'dogTrainingGrad']);
});
