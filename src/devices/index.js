// Device definitions, in dataset order.
//
// Each definition provides:
//   id, name, file, type, search, view   – metadata and camera framing
//   initial() / simulate(state)          – telemetry state and the next simulated reading
//   readouts(state)                      – dataset features shown in the panel
//   controls                             – [{ label(state), run(state) }] manual interactions
//   build()                              – { group, apply(state, prev), tick?(dt, t) }
import fridge from './fridge.js';
import garage from './garage.js';
import gps from './gps.js';
import modbus from './modbus.js';
import motion from './motion.js';
import thermostat from './thermostat.js';
import weather from './weather.js';

export default [fridge, garage, gps, modbus, motion, thermostat, weather];
