import {types, operator} from 'putout';
import {
    itemOf,
    setCursor,
    clearCursor,
    isCursorPath,
} from '../cursor.js';

const {stringLiteral} = types;
const {createTypeChecker} = operator;

const isLeavableSubmenu = createTypeChecker([
    '-: -> !ArrayExpression',
    '+: parentPath -> !ExpressionStatement',
]);

const submenuOf = (path) => itemOf(path).parentPath.parentPath;

export const report = () => `Leave submenu`;

export const include = () => [
    '"cursor"',
];

export const filter = (path, {options}) => {
    const array = submenuOf(path);
    
    return isLeavableSubmenu(array) && isCursorPath(path, options);
};

export const fix = (path) => {
    const array = submenuOf(path);
    
    clearCursor(path);
    array.node.elements[0] = stringLiteral('off');
    setCursor(array.parentPath);
};
