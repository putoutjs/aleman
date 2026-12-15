import {createStore} from './state.js';
import {createRender} from './render.js';
import {wireAddons} from './addons.js';
import {createVimParser} from '../aleman/vim.js';

export {createRender} from './render.js';
export {wireAddons} from './addons.js';
export {createDSL} from './dsl.js';
export {createStore} from './state.js';

const isNameNotMatch = ({name}) => !name;
const isNameMatch = ({name}) => name;

export const createComponent = (element, {template, rules, commands, addons = [], state = {}, options = {}, document}) => {
    const store = createStore(state);
    const render = createRender(template, {
        rules,
        options,
    });
    
    const vim = createVimParser();
    const namedAddons = addons.filter(isNameMatch);
    const globalAddons = addons.filter(isNameNotMatch);
    let listener;
    
    store.subscribe((current) => {
        const [changed, html] = render({
            ...current,
            ...options,
        });
        
        if (changed) {
            element.innerHTML = html;
            wireAddons(namedAddons, {
                store,
                commands,
                options,
                vim,
                element,
                document,
            });
        }
        
        listener?.(current);
    });
    
    wireAddons(globalAddons, {
        store,
        commands,
        options,
        vim,
        element,
        document,
    });
    
    // trigger initial render
    store.setState({});
    
    return {
        getState: () => store.getState(),
        setState: (patch) => store.setState(patch),
        subscribe: (fn) => {
            listener = fn;
        },
        run: (event, addon) => {
            const command = commands[addon];
            const current = store.getState();
            
            if (!command)
                return;
            
            store.setState(command(current, options));
        },
        show: (x, y) => store.setState(commands.show?.({
            ...store.getState(),
            x,
            y,
        }) || {}),
        hide: () => store.setState(commands.hide?.(store.getState()) || {}),
    };
};
