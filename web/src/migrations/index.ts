import * as migration_20261230_184849_users from './20261230_184849_users';
import * as migration_20261230_185710_content from './20261230_185710_content';
import * as migration_20270101_071648_media_sizes from './20270101_071648_media_sizes';
import * as migration_20270101_125304_enquiries from './20270101_125304_enquiries';

export const migrations = [
  {
    up: migration_20261230_184849_users.up,
    down: migration_20261230_184849_users.down,
    name: '20261230_184849_users',
  },
  {
    up: migration_20261230_185710_content.up,
    down: migration_20261230_185710_content.down,
    name: '20261230_185710_content',
  },
  {
    up: migration_20270101_071648_media_sizes.up,
    down: migration_20270101_071648_media_sizes.down,
    name: '20270101_071648_media_sizes',
  },
  {
    up: migration_20270101_125304_enquiries.up,
    down: migration_20270101_125304_enquiries.down,
    name: '20270101_125304_enquiries'
  },
];
