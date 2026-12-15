import {
    template,
    types,
    operator,
} from 'putout';
import {getKeyName} from '../../../state/transformer/rules/cursor.js';

const createMenuItemProp = (icon) => (property) => createMenuItem(property, {
    icon,
});

const {
    isExpressionStatement,
    isObjectProperty,
    jsxText,
    isArrayExpression,
} = types;

const {
    replaceWith,
    removeClassName,
    setAttributeValue,
    createTypeChecker,
} = operator;

const isOn = createTypeChecker([
    ['+: node.elements.0.value', '=', 'on'],
]);

const isSelected = ({node}) => {
    if (isObjectProperty(node))
        return node.value.value;
    
    return node.elements[1].value === 'cursor';
};

const getMenuPath = (path) => {
    const names = [];
    
    for (let current = path; current; current = current.parentPath)
        if (isObjectProperty(current))
            names.unshift(getKeyName(current.node));
    
    return names.join('.');
};

export const report = () => `Build menu`;
export const include = () => [
    'ObjectProperty',
    'ArrayExpression',
];

const ENTITIES = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '{': '&#123;',
    '}': '&#125;',
    '"': '&quot;',
};

const escapeText = (a) => a.replace(/[&<>{}]/g, (char) => ENTITIES[char]);
const escapeAttribute = (a) => a.replace(/[&<>{}"]/g, (char) => ENTITIES[char]);

const getIconName = (name) => 'icon-' + name
    .replace(/[()]/g, '')
    .replace(/\s/g, '-')
    .toLowerCase();

const createIconClass = (path, icon) => icon ? ` icon ${getIconName(getKeyName(path.node))}` : '';

const createMenuItem = (path, {icon} = {}) => {
    const name = escapeText(getKeyName(path.node));
    const valuePath = path.get('value');
    
    if (isArrayExpression(valuePath)) {
        const objectPath = valuePath.get('elements').at(-1);
        const children = [];
        
        for (const prop of objectPath.get('properties').map(createMenuItemProp(icon))) {
            children.push(prop);
            children.push(jsxText('\n'));
        }
        
        const submenu = createSubmenu(valuePath, {
            icon,
        });
        
        submenu.children[3].children = [
            jsxText('\n'),
            ...children,
        ];
        
        return submenu;
    }
    
    const classSelected = isSelected(path) ? ' menu-item-selected' : '';
    const classIcon = createIconClass(path, icon);
    
    const node = template.ast.fresh(`
        <li data-name="menu-item" className="menu-item${classIcon}${classSelected}" data-menu-path="${escapeAttribute(getMenuPath(path))}">
            <label data-menu-path="${escapeAttribute(getMenuPath(path))}">${name}</label>
        </li>
    `);
    
    return node;
};

const createUL = (path) => {
    const node = template.ast.fresh(`
        <ul className="menu menu-hidden"></ul>
    `);
    
    if (isOn(path))
        removeClassName(node, 'menu-hidden');
    
    return node;
};

const createSubmenu = (path, {icon} = {}) => {
    const name = escapeText(getKeyName(path.parentPath.node));
    const menuHidden = isOn(path) ? '' : ' menu-hidden';
    const classShow = isOn(path) ? ' menu-submenu-show' : '';
    const classSelected = isSelected(path) || isOn(path) ? ' menu-item-selected' : '';
    const classIcon = icon ? ` icon ${getIconName(getKeyName(path.parentPath.node))}` : '';
    
    const node = template.ast.fresh(`
        <li data-name="menu-item" className="menu-item${classIcon} menu-submenu${classSelected}${classShow}" data-menu-path="${escapeAttribute(getMenuPath(path))}">
            <label data-menu-path="${escapeAttribute(getMenuPath(path))}">${name}</label>
            <ul className="menu${menuHidden}"></ul>
        </li>
    `);
    
    return node;
};

export const fix = (path, {options}) => {
    const {position, icon} = options;
    const {top, left} = position;
    
    if (isObjectProperty(path)) {
        replaceWith(path, createMenuItem(path, {
            icon,
        }));
        return;
    }
    
    if (isArrayExpression(path)) {
        const ul = createUL(path);
        
        if (isExpressionStatement(path.parentPath)) {
            replaceWith(path, ul);
            setAttributeValue(ul, 'style', `left: ${left}px; top: ${top}px`);
        }
        
        const {properties} = path.node.elements.at(-1);
        const children = [];
        
        for (const prop of properties) {
            children.push(prop);
            children.push(jsxText('\n'));
        }
        
        ul.children = [
            jsxText('\n'),
            ...children,
        ];
        
        return;
    }
};
