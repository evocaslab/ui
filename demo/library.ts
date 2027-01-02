// Everything the demo documents: the root entry and the entries that export components of their own. The demo pages,
// the catalog and the tests that ask "is every export covered" read this one list.
import * as core from "../src";
import * as layouts from "../src/layouts";
import * as map from "../src/map";

export const library = { ...core, ...layouts, ...map };
