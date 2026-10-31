import { ingestExercises } from '../apps/api/src/exercises/ingest.js';
import { ingestRehabProtocols } from '../apps/api/src/rehab/ingest.js';
import { pool } from '../apps/api/src/db/db.js';

export async function seedAll() {
  console.log('Seeding clinical exercise catalog...');
  const exercisesResult = await ingestExercises();
  console.log('Exercise catalog seeded:', exercisesResult);

  console.log('Seeding clinical rehab protocols...');
  const protocolsResult = await ingestRehabProtocols();
  console.log('Rehab protocols seeded:', protocolsResult);

  return { exercises: exercisesResult, protocols: protocolsResult };
}

// Run directly from CLI
if (process.argv[1]?.endsWith('seed-all.js')) {
  seedAll()
    .then((res) => {
      console.log('Database seeding finished successfully:', res);
      pool.end().then(() => process.exit(0));
    })
    .catch((err) => {
      console.error('Database seeding failed:', err);
      pool.end().then(() => process.exit(1));
    });
}
