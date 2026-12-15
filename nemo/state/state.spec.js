import {extend} from 'supertape';
import {montag} from 'montag';
import {createState, updateState} from './state.js';
import {printState} from './print-state.js';
import {parseState} from './parse-state.js';

const noop = () => {};

const test = extend({
    updateState: (operator) => (command, source, expected, options) => {
        const state = parseState(source);
        const updatedState = updateState(command, state, options);
        const result = printState(updatedState);
        
        return operator.equal(result, expected);
    },
});

test('state: createState', (t) => {
    const menu = {
        Hello: noop,
        World: {
            A: noop,
            B: noop,
        },
    };
    
    const result = createState({
        name: 'hello',
        menu,
    });
    
    const expected = {
        name: 'hello',
        index: -1,
        insideSubmenu: false,
        position: {
            x: 0,
            y: 20,
        },
        show: true,
        submenuIndex: -1,
        infiniteScroll: false,
        items: [{
            name: 'Hello',
            path: 'Hello',
            selected: false,
        }, {
            name: 'World',
            path: 'World',
            selected: false,
            submenu: {
                items: [{
                    name: 'A',
                    path: 'World.A',
                    selected: false,
                }, {
                    name: 'B',
                    path: 'World.B',
                    selected: false,
                }],
                show: false,
            },
        }],
    };
    
    t.deepEqual(result, expected);
    t.end();
});

test('state: updateState: down', (t) => {
    const from = montag`
        -Hello
        -World*
    `;
    
    const to = montag`
        +Hello
        -World*
    `;
    
    t.updateState('down', from, to);
    t.end();
});

test('state: updateState: down: first selected', (t) => {
    const from = montag`
        +Hello
        -World*
    `;
    
    const to = montag`
        -Hello
        +World*
    `;
    
    t.updateState('down', from, to);
    t.end();
});

test('state: updateState: down: last selected', (t) => {
    const from = montag`
        -Hello
        +World
    `;
    
    const to = montag`
        -Hello
        +World
    `;
    
    t.updateState('down', from, to);
    t.end();
});

test('state: updateState: up', (t) => {
    const from = montag`
        -Hello
        +World
    `;
    
    const to = montag`
        +Hello
        -World
    `;
    
    t.updateState('up', from, to);
    t.end();
});

test('state: updateState: first', (t) => {
    const from = montag`
        +Hello
        -World
    `;
    
    const to = montag`
        +Hello
        -World
    `;
    
    t.updateState('up', from, to);
    t.end();
});

test('state: updateState: down: 2', (t) => {
    const from = montag`
        +Hello
        -World
        -ABC
    `;
    
    const to = montag`
        -Hello
        -World
        +ABC
    `;
    
    t.updateState('down', from, to, {
        count: 2,
    });
    t.end();
});

test('state: updateState: down: more', (t) => {
    const from = montag`
        +Hello
        -World
        -ABC
    `;
    
    const to = montag`
        -Hello
        +World
        -ABC
    `;
    
    t.updateState('down', from, to, {
        count: 4,
        infiniteScroll: true,
    });
    t.end();
});

test('state: updateState: up: couple', (t) => {
    const from = montag`
        -Hello
        -World
        +ABC
    `;
    
    const to = montag`
        +Hello
        -World
        -ABC
    `;
    
    t.updateState('up', from, to, {
        count: 4,
    });
    t.end();
});

test('state: updateState: down: infiniteScroll: selects last', (t) => {
    const from = montag`
        +Hello
        -World
    `;
    
    const to = montag`
        -Hello
        +World
    `;
    
    t.updateState('down', from, to, {
        infiniteScroll: true,
    });
    t.end();
});

test('state: updateState: down: infiniteScroll: wraps to first', (t) => {
    const from = montag`
        -Hello
        +World
    `;
    
    const to = montag`
        +Hello
        -World
    `;
    
    t.updateState('down', from, to, {
        infiniteScroll: true,
    });
    t.end();
});

test('state: updateState: down: infiniteScroll: reaches last of three', (t) => {
    const from = montag`
        -Hello
        +World
        -ABC
    `;
    
    const to = montag`
        -Hello
        -World
        +ABC
    `;
    
    t.updateState('down', from, to, {
        infiniteScroll: true,
    });
    t.end();
});

test('state: updateState: up: infiniteScroll: wraps to last', (t) => {
    const from = montag`
        +Hello
        -World
    `;
    
    const to = montag`
        -Hello
        +World
    `;
    
    t.updateState('up', from, to, {
        infiniteScroll: true,
    });
    t.end();
});

test('state: updateState: up: infiniteScroll', (t) => {
    const from = montag`
        -Hello
        -World
        +ABC
    `;
    
    const to = montag`
        -Hello
        +World
        -ABC
    `;
    
    t.updateState('up', from, to, {
        count: 4,
        infiniteScroll: true,
    });
    t.end();
});

test('state: updateState: up: submenu', (t) => {
    const from = montag`
        -Hello
        -World
        +ABC>
            -A
            -B
    `;
    
    const to = montag`
        -Hello
        +World
        -ABC*
    `;
    
    t.updateState('up', from, to);
    t.end();
});

test('state: updateState: down: submenu', (t) => {
    const from = montag`
        -Hello
        +World
        -ABC*
    `;
    
    const to = montag`
        -Hello
        -World
        +ABC*
    `;
    
    t.updateState('down', from, to);
    t.end();
});

test('state: updateState: right: opens submenu', (t) => {
    const from = montag`
        -Hello
        +World*
    `;
    
    const to = montag`
        -Hello
        +World>
    `;
    
    t.updateState('right', from, to);
    t.end();
});

test('state: updateState: right: leaf: noop', (t) => {
    const from = montag`
        -Hello
        +World
    `;
    
    const to = montag`
        -Hello
        +World
    `;
    
    t.updateState('right', from, to);
    t.end();
});

test('state: updateState: right: no selection: noop', (t) => {
    const from = montag`
        -Hello
        -World*
    `;
    
    const to = montag`
        -Hello
        -World*
    `;
    
    t.updateState('right', from, to);
    t.end();
});

test('state: updateState: left: closes submenu', (t) => {
    const from = montag`
        -Hello
        +World>
    `;
    
    const to = montag`
        -Hello
        +World*
    `;
    
    t.updateState('left', from, to);
    t.end();
});

test('state: updateState: left: leaf: noop', (t) => {
    const from = montag`
        -Hello
        +World
    `;
    
    const to = montag`
        -Hello
        +World
    `;
    
    t.updateState('left', from, to);
    t.end();
});

test('state: updateState: esc', (t) => {
    const from = montag`
        +Hello
        -World*
    `;
    
    const to = montag`
        -Hello
        -World*
    `;
    
    t.updateState('esc', from, to);
    t.end();
});

test('state: updateState: esc: submenu', (t) => {
    const from = montag`
        -Hello
        +ABC>
            -A
            -B
    `;
    
    const to = montag`
        -Hello
        -ABC*
    `;
    
    t.updateState('esc', from, to);
    t.end();
});

test('state: updateState: gg', (t) => {
    const from = montag`
        -Hello
        +World
        -ABC
    `;
    
    const to = montag`
        +Hello
        -World
        -ABC
    `;
    
    t.updateState('gg', from, to);
    t.end();
});

test('state: updateState: gg: no selection', (t) => {
    const from = montag`
        -Hello
        -World
    `;
    
    const to = montag`
        +Hello
        -World
    `;
    
    t.updateState('gg', from, to);
    t.end();
});

test('state: updateState: gg: submenu', (t) => {
    const from = montag`
        -Hello
        +ABC>
            -A
            -B
    `;
    
    const to = montag`
        +Hello
        -ABC*
    `;
    
    t.updateState('gg', from, to);
    t.end();
});

test('state: updateState: shift-g', (t) => {
    const from = montag`
        +Hello
        -World
        -ABC
    `;
    
    const to = montag`
        -Hello
        -World
        +ABC
    `;
    
    t.updateState('shift-g', from, to);
    t.end();
});

test('state: updateState: shift-g: no selection', (t) => {
    const from = montag`
        -Hello
        -World
    `;
    
    const to = montag`
        -Hello
        +World
    `;
    
    t.updateState('shift-g', from, to);
    t.end();
});

test('state: updateState: shift-g: submenu', (t) => {
    const from = montag`
        -Hello
        +ABC>
            -A
            -B
    `;
    
    const to = montag`
        -Hello
        +ABC*
    `;
    
    t.updateState('shift-g', from, to);
    t.end();
});

test('state: updateState: reset clears selection and submenus', (t) => {
    const state = parseState('+New>\n    +File');
    
    state.insideSubmenu = true;
    const result = updateState('reset', state);
    
    const expected = {
        index: -1,
        submenuIndex: -1,
        insideSubmenu: false,
        show: true,
        selected: false,
        submenu: {
            show: false,
            items: [{
                name: 'File',
                path: 'New.File',
                selected: false,
            }],
        },
    };
    
    t.deepEqual({
        index: result.index,
        submenuIndex: result.submenuIndex,
        insideSubmenu: result.insideSubmenu,
        show: result.show,
        selected: result.items[0].selected,
        submenu: result.items[0].submenu,
    }, expected);
    t.end();
});
