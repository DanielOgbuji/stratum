const noDerivedStateInEffect = {
  meta: {
    type: "suggestion",
    docs: { description: "Flag useEffect that only sets derived state instead of computing during render" },
    messages: {
      derivedState: "This effect only sets derived state. Compute `{{name}}` during render instead.",
    },
    schema: [],
  },
  create(context) {
    function isSetter(name) {
      return /^set[A-Z]/.test(name)
    }
    function exprUsesOnly(expr, allowed) {
      if (!expr) return false
      if (expr.type === "Identifier") return allowed.includes(expr.name)
      if (expr.type === "Literal") return true
      if (expr.type === "TemplateLiteral") return expr.expressions.every(e => exprUsesOnly(e, allowed))
      if (expr.type === "BinaryExpression" || expr.type === "LogicalExpression")
        return exprUsesOnly(expr.left, allowed) && exprUsesOnly(expr.right, allowed)
      if (expr.type === "ConditionalExpression")
        return exprUsesOnly(expr.test, allowed) && exprUsesOnly(expr.consequent, allowed) && exprUsesOnly(expr.alternate, allowed)
      if (expr.type === "MemberExpression") return exprUsesOnly(expr.object, allowed)
      if (expr.type === "CallExpression")
        return expr.arguments.every(a => exprUsesOnly(a, allowed)) && exprUsesOnly(expr.callee, allowed)
      return false
    }
    return {
      CallExpression(node) {
        const callee = node.callee
        if (callee.type !== "Identifier" || callee.name !== "useEffect") return
        if (node.arguments.length !== 2) return
        const cb = node.arguments[0]
        if (cb.type !== "ArrowFunctionExpression" && cb.type !== "FunctionExpression") return
        if (cb.body.type !== "BlockStatement" || cb.body.body.length !== 1) return
        const stmt = cb.body.body[0]
        if (stmt.type !== "ExpressionStatement") return
        const expr = stmt.expression
        if (expr.type !== "CallExpression" || expr.callee.type !== "Identifier" || !isSetter(expr.callee.name)) return
        const depArr = node.arguments[1]
        if (depArr.type !== "ArrayExpression") return
        const deps = depArr.elements.filter(Boolean).map(e => e.type === "Identifier" ? e.name : null).filter(Boolean)
        const setArg = expr.arguments[0]
        if (exprUsesOnly(setArg, deps)) {
          const name = expr.callee.name.replace(/^set/, "").toLowerCase()
          context.report({ node: expr, messageId: "derivedState", data: { name } })
        }
      },
    }
  },
}

const noInvisibleState = {
  meta: {
    type: "suggestion",
    docs: { description: "Flag useState variables never referenced in JSX — should be useRef" },
    messages: {
      useRef: "State variable `{{name}}` is never referenced in JSX. Use `useRef` instead to avoid re-renders.",
    },
    schema: [],
  },
  create(context) {
    const states = new Map()
    const jsxRefs = new Set()

    return {
      VariableDeclarator(node) {
        if (!node.init || node.init.type !== "CallExpression") return
        const callee = node.init.callee
        if (callee.type !== "Identifier" || callee.name !== "useState") return
        if (node.id.type !== "ArrayPattern" || !node.id.elements[0] || node.id.elements[0].type !== "Identifier") return
        states.set(node.id.elements[0].name, node)
      },
      JSXExpressionContainer(node) {
        function walk(e) {
          if (!e) return
          if (e.type === "Identifier") jsxRefs.add(e.name)
          else if (e.type === "MemberExpression") walk(e.object)
          else if (e.type === "CallExpression") { walk(e.callee); e.arguments.forEach(walk) }
          else if (e.type === "BinaryExpression" || e.type === "LogicalExpression") { walk(e.left); walk(e.right) }
          else if (e.type === "ConditionalExpression") { walk(e.test); walk(e.consequent); walk(e.alternate) }
          else if (e.type === "TemplateLiteral") e.expressions.forEach(walk)
        }
        walk(node.expression)
      },
      'Program:exit'() {
        for (const [name, node] of states) {
          if (!jsxRefs.has(name)) {
            context.report({ node, messageId: "useRef", data: { name } })
          }
        }
      },
    }
  },
}

const noRedundantUseCallback = {
  meta: {
    type: "suggestion",
    docs: { description: "Flag useCallback when result is only passed to native HTML elements" },
    messages: {
      redundant: "This `useCallback` is only passed to `<{{tag}}>` (native element). Reference stability provides no benefit to DOM elements.",
    },
    schema: [],
  },
  create(context) {
    const callbacks = new Map()
    const usages = new Map()

    return {
      VariableDeclarator(node) {
        if (node.id?.type !== "Identifier") return
        if (node.init?.type !== "CallExpression") return
        const callee = node.init.callee
        if (callee.type !== "Identifier" || callee.name !== "useCallback") return
        callbacks.set(node.id.name, node)
        usages.set(node.id.name, null)
      },
      JSXAttribute(node) {
        if (!node.value || node.value.type !== "JSXExpressionContainer") return
        const expr = node.value.expression
        if (expr.type !== "Identifier") return
        const name = expr.name
        if (!callbacks.has(name)) return
        let el = node.parent
        while (el && el.type !== "JSXElement") el = el.parent
        if (!el) return
        const tag = el.openingElement?.name
        if (!tag || tag.type !== "JSXIdentifier") return
        const isNative = tag.name === tag.name.toLowerCase()
        if (!isNative) { usages.set(name, null); return }
        const existing = usages.get(name)
        if (existing === null) return
        if (!existing) usages.set(name, [])
        usages.get(name).push(tag.name)
      },
      'Program:exit'() {
        for (const [name, tags] of usages) {
          if (!tags || tags.length === 0) continue
          const node = callbacks.get(name)
          if (node) context.report({ node, messageId: "redundant", data: { tag: tags[0] } })
        }
      },
    }
  },
}

const noRestrictedDisable = {
  meta: {
    type: "problem",
    docs: { description: "Ban eslint-disable for exhaustive-deps rules" },
    messages: {
      banned: "Do not disable exhaustive-deps. Fix the dependency array instead.",
    },
    schema: [],
  },
  create(context) {
    const sourceCode = context.sourceCode
    const comments = sourceCode.getAllComments()
    for (const comment of comments) {
      if (comment.value.includes("eslint-disable-next-line @eslint-react/exhaustive-deps") ||
          comment.value.includes("eslint-disable @eslint-react/exhaustive-deps") ||
          comment.value.includes("eslint-disable-next-line react-hooks/exhaustive-deps") ||
          comment.value.includes("eslint-disable react-hooks/exhaustive-deps")) {
        context.report({ node: comment, messageId: "banned" })
      }
    }
    return {}
  },
}

const noPhosphorWithoutIconSuffix = {
  meta: {
    type: "problem",
    docs: { description: "Enforce Icon suffix on @phosphor-icons/react imports and JSX" },
    messages: {
      importSuffix: "Import `{{name}}` from @phosphor-icons/react must use Icon suffix: `{{name}}Icon`.",
      jsxSuffix: "JSX `<{{name}}>` from @phosphor-icons/react must use Icon suffix: `<{{name}}Icon>`.",
    },
    schema: [],
  },
  create(context) {
    const imported = new Map()

    return {
      ImportDeclaration(node) {
        if (node.source.value !== "@phosphor-icons/react") return
        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") continue
          const local = specifier.local.name
          const importedName = specifier.imported.name
          if (!importedName.endsWith("Icon")) {
            context.report({ node: specifier, messageId: "importSuffix", data: { name: importedName } })
          }
          imported.set(local, node)
        }
      },
      JSXIdentifier(node) {
        if (!imported.has(node.name)) return
        if (!node.name.endsWith("Icon")) {
          context.report({ node, messageId: "jsxSuffix", data: { name: node.name } })
        }
      },
    }
  },
}

const preferReadonlyProps = {
  meta: {
    type: "suggestion",
    docs: { description: "Enforce Readonly<Props> wrapper on React component props parameters" },
    messages: {
      wrapReadonly: "Props parameter should be wrapped with `Readonly<{{name}}>`.",
    },
    schema: [],
    fixable: "code",
  },
  create(context) {
    function getFunctionName(node) {
      if (node.id) return node.id.name
      if (node.parent?.type === "VariableDeclarator" && node.parent.id?.type === "Identifier") return node.parent.id.name
      return null
    }
    function isComponent(name) {
      return name && name[0] === name[0].toUpperCase()
    }
    function checkParam(param) {
      if (!param?.typeAnnotation) return
      const typeAnn = param.typeAnnotation.typeAnnotation
      if (typeAnn.type !== "TSTypeReference") return
      if (typeAnn.typeName.type !== "Identifier") return
      if (!typeAnn.typeName.name.endsWith("Props")) return
      if (typeAnn.typeName.name === "Readonly") return
      context.report({
        node: param,
        messageId: "wrapReadonly",
        data: { name: typeAnn.typeName.name },
        fix: (fixer) => {
          const src = context.sourceCode.getText(typeAnn)
          return fixer.replaceText(typeAnn, `Readonly<${src}>`)
        },
      })
    }
    return {
      FunctionDeclaration(node) {
        const name = getFunctionName(node)
        if (!isComponent(name)) return
        if (node.params.length > 0) checkParam(node.params[0])
      },
      VariableDeclarator(node) {
        if (!node.init) return
        if (node.init.type !== "ArrowFunctionExpression" && node.init.type !== "FunctionExpression") return
        const name = getFunctionName(node.init)
        if (!isComponent(name)) return
        if (node.init.params.length > 0) checkParam(node.init.params[0])
      },
    }
  },
}

export default {
  rules: {
    "no-derived-state-in-effect": noDerivedStateInEffect,
    "no-invisible-state": noInvisibleState,
    "no-redundant-usecallback-native": noRedundantUseCallback,
    "no-restricted-disable": noRestrictedDisable,
    "no-phosphor-without-icon-suffix": noPhosphorWithoutIconSuffix,
    "prefer-readonly-props": preferReadonlyProps,
  },
}
