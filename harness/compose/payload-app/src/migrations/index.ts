import * as migration_20260719_133617_initial from './20260719_133617_initial';
import * as migration_20261224_174115_payload_3_97 from './20261224_174115_payload_3_97';

export const migrations = [
  {
    up: migration_20260719_133617_initial.up,
    down: migration_20260719_133617_initial.down,
    name: '20260719_133617_initial',
  },
  {
    up: migration_20261224_174115_payload_3_97.up,
    down: migration_20261224_174115_payload_3_97.down,
    name: '20261224_174115_payload_3_97'
  },
];
