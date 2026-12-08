import { assertNotProduction } from "./guard-env.ts";
assertNotProduction(process.env);
