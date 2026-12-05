#!/usr/bin/env node

'use strict';

import pkg from '../package.json' with { type: 'json' };
import { program } from 'commander';

program
  .version(pkg.version)
  .command('info [options]', 'get information about compatable Meross smart device')
  .command('setup [options]', 'setup compatable Meross smart device')
  .command('key [options]', 'reconfigure the device signing key')
  .command('diagnose [options]', 'capture the raw HTTP response from a device')
  .command('sign [options]', 'print a signed MQTT request as JSON')
  .parse(process.argv);