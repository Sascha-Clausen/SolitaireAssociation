import type { WordBank } from '@/domain/generation/word-bank';

/**
 * A small valid word bank for generator tests: 8 categories of 8 words and one never-together
 * pair. The shipped bank is tested in `tests/integration/`.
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
  ],
  neverTogether: [['fruits', 'desserts']],
};
