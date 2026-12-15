import {test} from 'supertape';
import * as actions from './index.js';

const isOperationsLength = (a) => a.default.operations.length;

test('lunes: actions: every action has operations', (t) => {
    const result = Object
        .values(actions)
        .every(isOperationsLength);
    
    t.ok(result);
    t.end();
});
