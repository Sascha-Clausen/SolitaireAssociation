import type { WordBank } from '@/domain/generation/word-bank';

/**
 * A small valid word bank for generator tests: 24 categories of 8 words and one never-together
 * pair, so 23 can be picked together: two more than the 21 a Hard level can need. The shipped bank is tested
 * in `tests/infrastructure/data/`.
 */
export const TEST_WORD_BANK: WordBank = {
  version: 1,
  language: 'en',
  categories: [
    {
      id: 'fruits',
      name: 'Fruits',
      words: ['Apple', 'Banana', 'Mango', 'Pear', 'Kiwi', 'Grape', 'Peach', 'Melon'],
    },
    {
      id: 'animals',
      name: 'Animals',
      words: ['Dog', 'Cat', 'Horse', 'Sheep', 'Goat', 'Rabbit', 'Mouse', 'Cow'],
    },
    {
      id: 'tools',
      name: 'Tools',
      words: ['Hammer', 'Saw', 'Drill', 'Wrench', 'Chisel', 'Pliers', 'Axe', 'File'],
    },
    {
      id: 'vehicles',
      name: 'Vehicles',
      words: ['Car', 'Bus', 'Train', 'Truck', 'Bicycle', 'Tram', 'Van', 'Scooter'],
    },
    {
      id: 'instruments',
      name: 'Instruments',
      words: ['Piano', 'Violin', 'Flute', 'Drum', 'Harp', 'Tuba', 'Cello', 'Banjo'],
    },
    {
      id: 'desserts',
      name: 'Desserts',
      words: ['Ice Cream', 'Pie', 'Cake', 'Tart', 'Fudge', 'Mousse', 'Pudding', 'Brownie'],
    },
    {
      id: 'colors',
      name: 'Colors',
      words: ['Red', 'Blue', 'Green', 'Purple', 'Yellow', 'White', 'Black', 'Pink'],
    },
    {
      id: 'sports',
      name: 'Sports',
      words: ['Tennis', 'Golf', 'Rugby', 'Hockey', 'Boxing', 'Rowing', 'Judo', 'Skiing'],
    },
    {
      id: 'furniture',
      name: 'Furniture',
      words: ['Chair', 'Table', 'Sofa', 'Desk', 'Bed', 'Shelf', 'Stool', 'Bench'],
    },
    {
      id: 'weather',
      name: 'Weather',
      words: ['Rain', 'Snow', 'Wind', 'Fog', 'Hail', 'Sleet', 'Storm', 'Frost'],
    },
    {
      id: 'trees',
      name: 'Trees',
      words: ['Oak', 'Pine', 'Birch', 'Maple', 'Willow', 'Cedar', 'Elm', 'Beech'],
    },
    {
      id: 'planets',
      name: 'Planets',
      words: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'],
    },
    {
      id: 'birds',
      name: 'Birds',
      words: ['Eagle', 'Robin', 'Owl', 'Crow', 'Swan', 'Heron', 'Parrot', 'Finch'],
    },
    {
      id: 'fish',
      name: 'Fish',
      words: ['Salmon', 'Trout', 'Cod', 'Tuna', 'Shark', 'Carp', 'Pike', 'Herring'],
    },
    {
      id: 'metals',
      name: 'Metals',
      words: ['Iron', 'Copper', 'Gold', 'Silver', 'Tin', 'Zinc', 'Lead', 'Nickel'],
    },
    {
      id: 'clothing',
      name: 'Clothing',
      words: ['Shirt', 'Coat', 'Scarf', 'Jacket', 'Sock', 'Glove', 'Hat', 'Dress'],
    },
    {
      id: 'body-parts',
      name: 'Body Parts',
      words: ['Arm', 'Leg', 'Knee', 'Elbow', 'Nose', 'Ear', 'Chin', 'Ankle'],
    },
    {
      id: 'kitchen',
      name: 'Kitchen',
      words: ['Spoon', 'Fork', 'Knife', 'Ladle', 'Whisk', 'Kettle', 'Pan', 'Grater'],
    },
    {
      id: 'flowers',
      name: 'Flowers',
      words: ['Rose', 'Tulip', 'Daisy', 'Lily', 'Orchid', 'Poppy', 'Iris', 'Lotus'],
    },
    {
      id: 'countries',
      name: 'Countries',
      words: ['France', 'Spain', 'Italy', 'Peru', 'Chile', 'Japan', 'Egypt', 'Kenya'],
    },
    {
      id: 'gems',
      name: 'Gems',
      words: ['Ruby', 'Emerald', 'Diamond', 'Pearl', 'Opal', 'Topaz', 'Sapphire', 'Jade'],
    },
    {
      id: 'shapes',
      name: 'Shapes',
      words: ['Circle', 'Square', 'Triangle', 'Oval', 'Cube', 'Sphere', 'Cone', 'Pyramid'],
    },
    {
      id: 'jobs',
      name: 'Jobs',
      words: ['Doctor', 'Nurse', 'Pilot', 'Baker', 'Farmer', 'Teacher', 'Lawyer', 'Plumber'],
    },
    {
      id: 'drinks',
      name: 'Drinks',
      words: ['Tea', 'Coffee', 'Juice', 'Milk', 'Water', 'Soda', 'Cocoa', 'Lemonade'],
    },
  ],
  neverTogether: [['fruits', 'desserts']],
};
