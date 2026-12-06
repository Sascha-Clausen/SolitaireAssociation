import type { WordBank } from '@/domain/generation/word-bank';

/**
 * A small valid word bank for generator tests: 12 categories of 8 words and one never-together
 * pair, so a Hard level's 9 categories can be picked with two to spare. The shipped bank is tested
 * in `tests/infrastructure/data/`.
 */
export const TEST_WORD_BANK: WordBank = {
  version: 1,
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
  ],
  neverTogether: [['fruits', 'desserts']],
};
