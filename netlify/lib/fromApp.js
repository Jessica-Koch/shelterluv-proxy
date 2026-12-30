// Turns the app's public dog list into the shape the website's pages were
// written for, which is Shelterluv's. The pages are unchanged.

const unix = (date) => (date ? Math.floor(Date.parse(date) / 1000) : null);

// Whole months, or null: the page says "Age unknown" for null and "Under 1
// month old" for zero.
const ageInMonths = (dateOfBirth, now) => {
  if (!dateOfBirth) return null;
  const born = new Date(dateOfBirth);
  const months =
    (now.getUTCFullYear() - born.getUTCFullYear()) * 12 + now.getUTCMonth() - born.getUTCMonth();
  return now.getUTCDate() < born.getUTCDate() ? months - 1 : months;
};

const titleCase = (word) => (word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : null);

// A tile saying a dog is good with something gives way to the app's answer. A
// warning or a preference is always kept: losing one would show a tick.
const REASSURING = /^good with (dogs|cats|kids|children)$/i;
// The page finds the training badge by this name, not by the tile's label.
const GRAD_LABEL = 'Professional training graduate';

const compatibility = (dog) => {
  const names = [];
  if (dog.goodWithDogs === 'NO') names.push('Not Good with Dogs');
  else if (dog.goodWithFemaleDogs === 'NO') names.push('male dog home preferred');
  else if (dog.goodWithMaleDogs === 'NO') names.push('female dog home preferred');
  if (dog.goodWithCats === 'YES') names.push('Good with Cats');
  if (dog.goodWithCats === 'NO') names.push('Not Good with Cats');
  if (dog.goodWithKids === 'NO') names.push('not good with kids');
  else if (dog.kidsAge === 'OLDER_ONLY') names.push('Older-child home preferred');
  return names;
};

// Both halves of a mix, or null: the page splits on the slash.
const both = (first, second) => [first, second].filter(Boolean).join('/') || null;

const toWebsiteDog = (dog, now) => {
  const id = dog.listingNumber ?? dog.id;
  const tiles = (dog.publicAttributes ?? []).filter((name) => !REASSURING.test(name) && name !== GRAD_LABEL);
  const said = new Set(tiles.map((name) => name.toLowerCase()));
  const added = compatibility(dog).filter((name) => !said.has(name.toLowerCase()));
  if (dog.trainingGrad) added.push('dogTrainingGrad');
  return {
    ID: id,
    'Internal-ID': id,
    // The dog's id in the app, whatever number the page shows. The page puts it
    // on its Apply links, so an application says which dog and not only a name.
    AppId: dog.id,
    Type: 'Dog',
    Name: dog.name,
    Sex: titleCase(dog.sex),
    Color: both(dog.color, dog.colorSecondary),
    Breed: both(dog.breed, dog.breedSecondary),
    Age: ageInMonths(dog.dateOfBirth, now),
    DOBUnixTime: unix(dog.dateOfBirth),
    LastIntakeUnixTime: unix(dog.intakeDate),
    CurrentWeightPounds: dog.weightLbs == null ? null : String(dog.weightLbs),
    Altered: dog.altered ? 'Yes' : 'No',
    Description: dog.publicBio,
    CoverPhoto: dog.photoUrls?.[0] ?? null,
    Photos: dog.photoUrls ?? [],
    Videos: dog.videos ?? [],
    InFoster: dog.inFoster,
    needsFoster: dog.needsFoster,
    Attributes: [...tiles, ...added].map((name) => ({ AttributeName: name, Publish: 'Yes' })),
  };
};

const toReply = (appDogs, now) => {
  const dogs = appDogs.map((dog) => toWebsiteDog(dog, now));
  const needsFoster = dogs.filter((d) => d.needsFoster).length;
  return {
    success: true,
    count: dogs.length,
    dogs,
    stats: { total: dogs.length, needsFoster, inFoster: dogs.length - needsFoster },
  };
};

module.exports = { toWebsiteDog, toReply };
