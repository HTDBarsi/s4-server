import {loadConfig} from '../src/config.js'; import {openDatabase} from '../src/storage/database.js'; const db=openDatabase(loadConfig()); db.close(); console.log('SQLite migrations applied');
