// \0rolldown/runtime.js
var __commonJSMin = (cb, mod) => () => (mod || (cb((mod = { exports: {} }).exports, mod, mod.exports), cb = null), mod.exports);
// \0vite/modulepreload-polyfill.js
(function polyfill() {
	const relList = document.createElement("link").relList;
	if (relList && relList.supports && relList.supports("modulepreload")) return;
	for (const link of document.querySelectorAll("link[rel=\"modulepreload\"]")) processPreload(link);
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			if (mutation.type !== "childList") continue;
			for (const node of mutation.addedNodes) if (node.tagName === "LINK" && node.rel === "modulepreload") processPreload(node);
		}
	}).observe(document, {
		childList: true,
		subtree: true
	});
	function getFetchOpts(link) {
		const fetchOpts = {};
		if (link.integrity) fetchOpts.integrity = link.integrity;
		if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
		if (link.crossOrigin === "use-credentials") fetchOpts.credentials = "include";
		else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
		else fetchOpts.credentials = "same-origin";
		return fetchOpts;
	}
	function processPreload(link) {
		if (link.ep) return;
		link.ep = true;
		const fetchOpts = getFetchOpts(link);
		fetch(link.href, fetchOpts);
	}
})();
// node_modules/scheduler/cjs/scheduler.production.js
/**
* @license React
* scheduler.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_scheduler_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	function push(heap, node) {
		var index = heap.length;
		heap.push(node);
		a: for (; 0 < index;) {
			var parentIndex = index - 1 >>> 1, parent = heap[parentIndex];
			if (0 < compare(parent, node)) heap[parentIndex] = node, heap[index] = parent, index = parentIndex;
			else break a;
		}
	}
	function peek(heap) {
		return 0 === heap.length ? null : heap[0];
	}
	function pop(heap) {
		if (0 === heap.length) return null;
		var first = heap[0], last = heap.pop();
		if (last !== first) {
			heap[0] = last;
			a: for (var index = 0, length = heap.length, halfLength = length >>> 1; index < halfLength;) {
				var leftIndex = 2 * (index + 1) - 1, left = heap[leftIndex], rightIndex = leftIndex + 1, right = heap[rightIndex];
				if (0 > compare(left, last)) rightIndex < length && 0 > compare(right, left) ? (heap[index] = right, heap[rightIndex] = last, index = rightIndex) : (heap[index] = left, heap[leftIndex] = last, index = leftIndex);
				else if (rightIndex < length && 0 > compare(right, last)) heap[index] = right, heap[rightIndex] = last, index = rightIndex;
				else break a;
			}
		}
		return first;
	}
	function compare(a, b) {
		var diff = a.sortIndex - b.sortIndex;
		return 0 !== diff ? diff : a.id - b.id;
	}
	exports.unstable_now = void 0;
	if ("object" === typeof performance && "function" === typeof performance.now) {
		var localPerformance = performance;
		exports.unstable_now = function() {
			return localPerformance.now();
		};
	} else {
		var localDate = Date, initialTime = localDate.now();
		exports.unstable_now = function() {
			return localDate.now() - initialTime;
		};
	}
	var taskQueue = [];
	var timerQueue = [];
	var taskIdCounter = 1;
	var currentTask = null;
	var currentPriorityLevel = 3;
	var isPerformingWork = !1;
	var isHostCallbackScheduled = !1;
	var isHostTimeoutScheduled = !1;
	var needsPaint = !1;
	var localSetTimeout = "function" === typeof setTimeout ? setTimeout : null;
	var localClearTimeout = "function" === typeof clearTimeout ? clearTimeout : null;
	var localSetImmediate = "undefined" !== typeof setImmediate ? setImmediate : null;
	function advanceTimers(currentTime) {
		for (var timer = peek(timerQueue); null !== timer;) {
			if (null === timer.callback) pop(timerQueue);
			else if (timer.startTime <= currentTime) pop(timerQueue), timer.sortIndex = timer.expirationTime, push(taskQueue, timer);
			else break;
			timer = peek(timerQueue);
		}
	}
	function handleTimeout(currentTime) {
		isHostTimeoutScheduled = !1;
		advanceTimers(currentTime);
		if (!isHostCallbackScheduled) if (null !== peek(taskQueue)) isHostCallbackScheduled = !0, isMessageLoopRunning || (isMessageLoopRunning = !0, schedulePerformWorkUntilDeadline());
		else {
			var firstTimer = peek(timerQueue);
			null !== firstTimer && requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
		}
	}
	var isMessageLoopRunning = !1;
	var taskTimeoutID = -1;
	var frameInterval = 5;
	var startTime = -1;
	function shouldYieldToHost() {
		return needsPaint ? !0 : exports.unstable_now() - startTime < frameInterval ? !1 : !0;
	}
	function performWorkUntilDeadline() {
		needsPaint = !1;
		if (isMessageLoopRunning) {
			var currentTime = exports.unstable_now();
			startTime = currentTime;
			var hasMoreWork = !0;
			try {
				a: {
					isHostCallbackScheduled = !1;
					isHostTimeoutScheduled && (isHostTimeoutScheduled = !1, localClearTimeout(taskTimeoutID), taskTimeoutID = -1);
					isPerformingWork = !0;
					var previousPriorityLevel = currentPriorityLevel;
					try {
						b: {
							advanceTimers(currentTime);
							for (currentTask = peek(taskQueue); null !== currentTask && !(currentTask.expirationTime > currentTime && shouldYieldToHost());) {
								var callback = currentTask.callback;
								if ("function" === typeof callback) {
									currentTask.callback = null;
									currentPriorityLevel = currentTask.priorityLevel;
									var continuationCallback = callback(currentTask.expirationTime <= currentTime);
									currentTime = exports.unstable_now();
									if ("function" === typeof continuationCallback) {
										currentTask.callback = continuationCallback;
										advanceTimers(currentTime);
										hasMoreWork = !0;
										break b;
									}
									currentTask === peek(taskQueue) && pop(taskQueue);
									advanceTimers(currentTime);
								} else pop(taskQueue);
								currentTask = peek(taskQueue);
							}
							if (null !== currentTask) hasMoreWork = !0;
							else {
								var firstTimer = peek(timerQueue);
								null !== firstTimer && requestHostTimeout(handleTimeout, firstTimer.startTime - currentTime);
								hasMoreWork = !1;
							}
						}
						break a;
					} finally {
						currentTask = null, currentPriorityLevel = previousPriorityLevel, isPerformingWork = !1;
					}
					hasMoreWork = void 0;
				}
			} finally {
				hasMoreWork ? schedulePerformWorkUntilDeadline() : isMessageLoopRunning = !1;
			}
		}
	}
	var schedulePerformWorkUntilDeadline;
	if ("function" === typeof localSetImmediate) schedulePerformWorkUntilDeadline = function() {
		localSetImmediate(performWorkUntilDeadline);
	};
	else if ("undefined" !== typeof MessageChannel) {
		var channel = new MessageChannel(), port = channel.port2;
		channel.port1.onmessage = performWorkUntilDeadline;
		schedulePerformWorkUntilDeadline = function() {
			port.postMessage(null);
		};
	} else schedulePerformWorkUntilDeadline = function() {
		localSetTimeout(performWorkUntilDeadline, 0);
	};
	function requestHostTimeout(callback, ms) {
		taskTimeoutID = localSetTimeout(function() {
			callback(exports.unstable_now());
		}, ms);
	}
	exports.unstable_IdlePriority = 5;
	exports.unstable_ImmediatePriority = 1;
	exports.unstable_LowPriority = 4;
	exports.unstable_NormalPriority = 3;
	exports.unstable_Profiling = null;
	exports.unstable_UserBlockingPriority = 2;
	exports.unstable_cancelCallback = function(task) {
		task.callback = null;
	};
	exports.unstable_forceFrameRate = function(fps) {
		0 > fps || 125 < fps ? console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported") : frameInterval = 0 < fps ? Math.floor(1e3 / fps) : 5;
	};
	exports.unstable_getCurrentPriorityLevel = function() {
		return currentPriorityLevel;
	};
	exports.unstable_next = function(eventHandler) {
		switch (currentPriorityLevel) {
			case 1:
			case 2:
			case 3:
				var priorityLevel = 3;
				break;
			default: priorityLevel = currentPriorityLevel;
		}
		var previousPriorityLevel = currentPriorityLevel;
		currentPriorityLevel = priorityLevel;
		try {
			return eventHandler();
		} finally {
			currentPriorityLevel = previousPriorityLevel;
		}
	};
	exports.unstable_requestPaint = function() {
		needsPaint = !0;
	};
	exports.unstable_runWithPriority = function(priorityLevel, eventHandler) {
		switch (priorityLevel) {
			case 1:
			case 2:
			case 3:
			case 4:
			case 5: break;
			default: priorityLevel = 3;
		}
		var previousPriorityLevel = currentPriorityLevel;
		currentPriorityLevel = priorityLevel;
		try {
			return eventHandler();
		} finally {
			currentPriorityLevel = previousPriorityLevel;
		}
	};
	exports.unstable_scheduleCallback = function(priorityLevel, callback, options) {
		var currentTime = exports.unstable_now();
		"object" === typeof options && null !== options ? (options = options.delay, options = "number" === typeof options && 0 < options ? currentTime + options : currentTime) : options = currentTime;
		switch (priorityLevel) {
			case 1:
				var timeout = -1;
				break;
			case 2:
				timeout = 250;
				break;
			case 5:
				timeout = 0x3fffffff;
				break;
			case 4:
				timeout = 1e4;
				break;
			default: timeout = 5e3;
		}
		timeout = options + timeout;
		priorityLevel = {
			id: taskIdCounter++,
			callback,
			priorityLevel,
			startTime: options,
			expirationTime: timeout,
			sortIndex: -1
		};
		options > currentTime ? (priorityLevel.sortIndex = options, push(timerQueue, priorityLevel), null === peek(taskQueue) && priorityLevel === peek(timerQueue) && (isHostTimeoutScheduled ? (localClearTimeout(taskTimeoutID), taskTimeoutID = -1) : isHostTimeoutScheduled = !0, requestHostTimeout(handleTimeout, options - currentTime))) : (priorityLevel.sortIndex = timeout, push(taskQueue, priorityLevel), isHostCallbackScheduled || isPerformingWork || (isHostCallbackScheduled = !0, isMessageLoopRunning || (isMessageLoopRunning = !0, schedulePerformWorkUntilDeadline())));
		return priorityLevel;
	};
	exports.unstable_shouldYield = shouldYieldToHost;
	exports.unstable_wrapCallback = function(callback) {
		var parentPriorityLevel = currentPriorityLevel;
		return function() {
			var previousPriorityLevel = currentPriorityLevel;
			currentPriorityLevel = parentPriorityLevel;
			try {
				return callback.apply(this, arguments);
			} finally {
				currentPriorityLevel = previousPriorityLevel;
			}
		};
	};
}));
// node_modules/scheduler/index.js
var require_scheduler = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = require_scheduler_production();
}));
// node_modules/react/cjs/react.production.js
/**
* @license React
* react.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_react_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
	var REACT_PORTAL_TYPE = Symbol.for("react.portal");
	var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
	var REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
	var REACT_PROFILER_TYPE = Symbol.for("react.profiler");
	var REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
	var REACT_CONTEXT_TYPE = Symbol.for("react.context");
	var REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
	var REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
	var REACT_MEMO_TYPE = Symbol.for("react.memo");
	var REACT_LAZY_TYPE = Symbol.for("react.lazy");
	var REACT_ACTIVITY_TYPE = Symbol.for("react.activity");
	var REACT_VIEW_TRANSITION_TYPE = Symbol.for("react.view_transition");
	var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
	function getIteratorFn(maybeIterable) {
		if (null === maybeIterable || "object" !== typeof maybeIterable) return null;
		maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
		return "function" === typeof maybeIterable ? maybeIterable : null;
	}
	var ReactNoopUpdateQueue = {
		isMounted: function() {
			return !1;
		},
		enqueueForceUpdate: function() {},
		enqueueReplaceState: function() {},
		enqueueSetState: function() {}
	};
	var assign = Object.assign;
	var emptyObject = {};
	function Component(props, context, updater) {
		this.props = props;
		this.context = context;
		this.refs = emptyObject;
		this.updater = updater || ReactNoopUpdateQueue;
	}
	Component.prototype.isReactComponent = {};
	Component.prototype.setState = function(partialState, callback) {
		if ("object" !== typeof partialState && "function" !== typeof partialState && null != partialState) throw Error("takes an object of state variables to update or a function which returns an object of state variables.");
		this.updater.enqueueSetState(this, partialState, callback, "setState");
	};
	Component.prototype.forceUpdate = function(callback) {
		this.updater.enqueueForceUpdate(this, callback, "forceUpdate");
	};
	function ComponentDummy() {}
	ComponentDummy.prototype = Component.prototype;
	function PureComponent(props, context, updater) {
		this.props = props;
		this.context = context;
		this.refs = emptyObject;
		this.updater = updater || ReactNoopUpdateQueue;
	}
	var pureComponentPrototype = PureComponent.prototype = new ComponentDummy();
	pureComponentPrototype.constructor = PureComponent;
	assign(pureComponentPrototype, Component.prototype);
	pureComponentPrototype.isPureReactComponent = !0;
	var isArrayImpl = Array.isArray;
	function noop() {}
	var ReactSharedInternals = {
		H: null,
		A: null,
		T: null,
		S: null
	};
	var hasOwnProperty = Object.prototype.hasOwnProperty;
	function ReactElement(type, key, props) {
		var refProp = props.ref;
		return {
			$$typeof: REACT_ELEMENT_TYPE,
			type,
			key,
			ref: void 0 !== refProp ? refProp : null,
			props
		};
	}
	function cloneAndReplaceKey(oldElement, newKey) {
		return ReactElement(oldElement.type, newKey, oldElement.props);
	}
	function isValidElement(object) {
		return "object" === typeof object && null !== object && object.$$typeof === REACT_ELEMENT_TYPE;
	}
	function escape(key) {
		var escaperLookup = {
			"=": "=0",
			":": "=2"
		};
		return "$" + key.replace(/[=:]/g, function(match) {
			return escaperLookup[match];
		});
	}
	var userProvidedKeyEscapeRegex = /\/+/g;
	function getElementKey(element, index) {
		return "object" === typeof element && null !== element && null != element.key ? escape("" + element.key) : index.toString(36);
	}
	function resolveThenable(thenable) {
		switch (thenable.status) {
			case "fulfilled": return thenable.value;
			case "rejected": throw thenable.reason;
			default: switch ("string" === typeof thenable.status ? thenable.then(noop, noop) : (thenable.status = "pending", thenable.then(function(fulfilledValue) {
				"pending" === thenable.status && (thenable.status = "fulfilled", thenable.value = fulfilledValue);
			}, function(error) {
				"pending" === thenable.status && (thenable.status = "rejected", thenable.reason = error);
			})), thenable.status) {
				case "fulfilled": return thenable.value;
				case "rejected": throw thenable.reason;
			}
		}
		throw thenable;
	}
	function mapIntoArray(children, array, escapedPrefix, nameSoFar, callback) {
		var type = typeof children;
		if ("undefined" === type || "boolean" === type) children = null;
		var invokeCallback = !1;
		if (null === children) invokeCallback = !0;
		else switch (type) {
			case "bigint":
			case "string":
			case "number":
				invokeCallback = !0;
				break;
			case "object": switch (children.$$typeof) {
				case REACT_ELEMENT_TYPE:
				case REACT_PORTAL_TYPE:
					invokeCallback = !0;
					break;
				case REACT_LAZY_TYPE: return invokeCallback = children._init, mapIntoArray(invokeCallback(children._payload), array, escapedPrefix, nameSoFar, callback);
			}
		}
		if (invokeCallback) return callback = callback(children), invokeCallback = "" === nameSoFar ? "." + getElementKey(children, 0) : nameSoFar, isArrayImpl(callback) ? (escapedPrefix = "", null != invokeCallback && (escapedPrefix = invokeCallback.replace(userProvidedKeyEscapeRegex, "$&/") + "/"), mapIntoArray(callback, array, escapedPrefix, "", function(c) {
			return c;
		})) : null != callback && (isValidElement(callback) && (callback = cloneAndReplaceKey(callback, escapedPrefix + (null == callback.key || children && children.key === callback.key ? "" : ("" + callback.key).replace(userProvidedKeyEscapeRegex, "$&/") + "/") + invokeCallback)), array.push(callback)), 1;
		invokeCallback = 0;
		var nextNamePrefix = "" === nameSoFar ? "." : nameSoFar + ":";
		if (isArrayImpl(children)) for (var i = 0; i < children.length; i++) nameSoFar = children[i], type = nextNamePrefix + getElementKey(nameSoFar, i), invokeCallback += mapIntoArray(nameSoFar, array, escapedPrefix, type, callback);
		else if (i = getIteratorFn(children), "function" === typeof i) for (children = i.call(children), i = 0; !(nameSoFar = children.next()).done;) nameSoFar = nameSoFar.value, type = nextNamePrefix + getElementKey(nameSoFar, i++), invokeCallback += mapIntoArray(nameSoFar, array, escapedPrefix, type, callback);
		else if ("object" === type) {
			if ("function" === typeof children.then) return mapIntoArray(resolveThenable(children), array, escapedPrefix, nameSoFar, callback);
			array = String(children);
			throw Error("Objects are not valid as a React child (found: " + ("[object Object]" === array ? "object with keys {" + Object.keys(children).join(", ") + "}" : array) + "). If you meant to render a collection of children, use an array instead.");
		}
		return invokeCallback;
	}
	function mapChildren(children, func, context) {
		if (null == children) return children;
		var result = [], count = 0;
		mapIntoArray(children, result, "", "", function(child) {
			return func.call(context, child, count++);
		});
		return result;
	}
	function lazyInitializer(payload) {
		if (-1 === payload._status) {
			var thenable = (0, payload._result)();
			thenable.then(function(moduleObject) {
				if (0 === payload._status || -1 === payload._status) payload._status = 1, payload._result = moduleObject, void 0 === thenable.status && (thenable.status = "fulfilled", thenable.value = moduleObject);
			}, function(error) {
				if (0 === payload._status || -1 === payload._status) payload._status = 2, payload._result = error, void 0 === thenable.status && (thenable.status = "rejected", thenable.reason = error);
			});
			-1 === payload._status && (payload._status = 0, payload._result = thenable);
		}
		if (1 === payload._status) return payload._result.default;
		throw payload._result;
	}
	var reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
		if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
			var event = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
				error
			});
			if (!window.dispatchEvent(event)) return;
		} else if ("object" === typeof process && "function" === typeof process.emit) {
			process.emit("uncaughtException", error);
			return;
		}
		console.error(error);
	};
	function startTransition(scope) {
		var prevTransition = ReactSharedInternals.T, currentTransition = {};
		currentTransition.types = null !== prevTransition ? prevTransition.types : null;
		ReactSharedInternals.T = currentTransition;
		try {
			var returnValue = scope(), onStartTransitionFinish = ReactSharedInternals.S;
			null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
			"object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && returnValue.then(noop, reportGlobalError);
		} catch (error) {
			reportGlobalError(error);
		} finally {
			null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
		}
	}
	function addTransitionType(type) {
		var transition = ReactSharedInternals.T;
		if (null !== transition) {
			var transitionTypes = transition.types;
			null === transitionTypes ? transition.types = [type] : -1 === transitionTypes.indexOf(type) && transitionTypes.push(type);
		} else startTransition(addTransitionType.bind(null, type));
	}
	var Children = {
		map: mapChildren,
		forEach: function(children, forEachFunc, forEachContext) {
			mapChildren(children, function() {
				forEachFunc.apply(this, arguments);
			}, forEachContext);
		},
		count: function(children) {
			var n = 0;
			mapChildren(children, function() {
				n++;
			});
			return n;
		},
		toArray: function(children) {
			return mapChildren(children, function(child) {
				return child;
			}) || [];
		},
		only: function(children) {
			if (!isValidElement(children)) throw Error("React.Children.only expected to receive a single React element child.");
			return children;
		}
	};
	exports.Activity = REACT_ACTIVITY_TYPE;
	exports.Children = Children;
	exports.Component = Component;
	exports.Fragment = REACT_FRAGMENT_TYPE;
	exports.Profiler = REACT_PROFILER_TYPE;
	exports.PureComponent = PureComponent;
	exports.StrictMode = REACT_STRICT_MODE_TYPE;
	exports.Suspense = REACT_SUSPENSE_TYPE;
	exports.ViewTransition = REACT_VIEW_TRANSITION_TYPE;
	exports.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = ReactSharedInternals;
	exports.__COMPILER_RUNTIME = {
		__proto__: null,
		c: function(size) {
			return ReactSharedInternals.H.useMemoCache(size);
		}
	};
	exports.addTransitionType = addTransitionType;
	exports.cache = function(fn) {
		return function() {
			return fn.apply(null, arguments);
		};
	};
	exports.cacheSignal = function() {
		return null;
	};
	exports.cloneElement = function(element, config, children) {
		if (null === element || void 0 === element) throw Error("The argument must be a React element, but you passed " + element + ".");
		var props = assign({}, element.props), key = element.key;
		if (null != config) for (propName in void 0 !== config.key && (key = "" + config.key), config) !hasOwnProperty.call(config, propName) || "key" === propName || "__self" === propName || "__source" === propName || "ref" === propName && void 0 === config.ref || (props[propName] = config[propName]);
		var propName = arguments.length - 2;
		if (1 === propName) props.children = children;
		else if (1 < propName) {
			for (var childArray = Array(propName), i = 0; i < propName; i++) childArray[i] = arguments[i + 2];
			props.children = childArray;
		}
		return ReactElement(element.type, key, props);
	};
	exports.createContext = function(defaultValue) {
		defaultValue = {
			$$typeof: REACT_CONTEXT_TYPE,
			_currentValue: defaultValue,
			_currentValue2: defaultValue,
			_threadCount: 0,
			Provider: null,
			Consumer: null
		};
		defaultValue.Provider = defaultValue;
		defaultValue.Consumer = {
			$$typeof: REACT_CONSUMER_TYPE,
			_context: defaultValue
		};
		return defaultValue;
	};
	exports.createElement = function(type, config, children) {
		var propName, props = {}, key = null;
		if (null != config) for (propName in void 0 !== config.key && (key = "" + config.key), config) hasOwnProperty.call(config, propName) && "key" !== propName && "__self" !== propName && "__source" !== propName && (props[propName] = config[propName]);
		var childrenLength = arguments.length - 2;
		if (1 === childrenLength) props.children = children;
		else if (1 < childrenLength) {
			for (var childArray = Array(childrenLength), i = 0; i < childrenLength; i++) childArray[i] = arguments[i + 2];
			props.children = childArray;
		}
		if (type && type.defaultProps) for (propName in childrenLength = type.defaultProps, childrenLength) void 0 === props[propName] && (props[propName] = childrenLength[propName]);
		return ReactElement(type, key, props);
	};
	exports.createRef = function() {
		return { current: null };
	};
	exports.forwardRef = function(render) {
		return {
			$$typeof: REACT_FORWARD_REF_TYPE,
			render
		};
	};
	exports.isValidElement = isValidElement;
	exports.lazy = function(ctor) {
		return {
			$$typeof: REACT_LAZY_TYPE,
			_payload: {
				_status: -1,
				_result: ctor
			},
			_init: lazyInitializer
		};
	};
	exports.memo = function(type, compare) {
		return {
			$$typeof: REACT_MEMO_TYPE,
			type,
			compare: void 0 === compare ? null : compare
		};
	};
	exports.startTransition = startTransition;
	exports.unstable_useCacheRefresh = function() {
		return ReactSharedInternals.H.useCacheRefresh();
	};
	exports.use = function(usable) {
		return ReactSharedInternals.H.use(usable);
	};
	exports.useActionState = function(action, initialState, permalink) {
		return ReactSharedInternals.H.useActionState(action, initialState, permalink);
	};
	exports.useCallback = function(callback, deps) {
		return ReactSharedInternals.H.useCallback(callback, deps);
	};
	exports.useContext = function(Context) {
		return ReactSharedInternals.H.useContext(Context);
	};
	exports.useDebugValue = function() {};
	exports.useDeferredValue = function(value, initialValue) {
		return ReactSharedInternals.H.useDeferredValue(value, initialValue);
	};
	exports.useEffect = function(create, deps) {
		return ReactSharedInternals.H.useEffect(create, deps);
	};
	exports.useEffectEvent = function(callback) {
		return ReactSharedInternals.H.useEffectEvent(callback);
	};
	exports.useId = function() {
		return ReactSharedInternals.H.useId();
	};
	exports.useImperativeHandle = function(ref, create, deps) {
		return ReactSharedInternals.H.useImperativeHandle(ref, create, deps);
	};
	exports.useInsertionEffect = function(create, deps) {
		return ReactSharedInternals.H.useInsertionEffect(create, deps);
	};
	exports.useLayoutEffect = function(create, deps) {
		return ReactSharedInternals.H.useLayoutEffect(create, deps);
	};
	exports.useMemo = function(create, deps) {
		return ReactSharedInternals.H.useMemo(create, deps);
	};
	exports.useOptimistic = function(passthrough, reducer) {
		return ReactSharedInternals.H.useOptimistic(passthrough, reducer);
	};
	exports.useReducer = function(reducer, initialArg, init) {
		return ReactSharedInternals.H.useReducer(reducer, initialArg, init);
	};
	exports.useRef = function(initialValue) {
		return ReactSharedInternals.H.useRef(initialValue);
	};
	exports.useState = function(initialState) {
		return ReactSharedInternals.H.useState(initialState);
	};
	exports.useSyncExternalStore = function(subscribe, getSnapshot, getServerSnapshot) {
		return ReactSharedInternals.H.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
	};
	exports.useTransition = function() {
		return ReactSharedInternals.H.useTransition();
	};
	exports.version = "19.3.1";
}));
// node_modules/react/index.js
var require_react = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = require_react_production();
}));
// node_modules/react-dom/cjs/react-dom.production.js
/**
* @license React
* react-dom.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_react_dom_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	var React = require_react();
	function formatProdErrorMessage(code) {
		var url = "https://react.dev/errors/" + code;
		if (1 < arguments.length) {
			url += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var i = 2; i < arguments.length; i++) url += "&args[]=" + encodeURIComponent(arguments[i]);
		}
		return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function noop() {}
	var Internals = {
		d: {
			f: noop,
			r: function() {
				throw Error(formatProdErrorMessage(522));
			},
			D: noop,
			C: noop,
			L: noop,
			m: noop,
			X: noop,
			S: noop,
			M: noop
		},
		p: 0,
		findDOMNode: null
	};
	var REACT_PORTAL_TYPE = Symbol.for("react.portal");
	var REACT_RECOVERABLE_TYPE = Symbol.for("react.recoverable");
	var REACT_OPTIMISTIC_KEY = Symbol.for("react.optimistic_key");
	function createPortal$1(children, containerInfo, implementation) {
		var key = 3 < arguments.length && void 0 !== arguments[3] ? arguments[3] : null;
		return {
			$$typeof: REACT_PORTAL_TYPE,
			key: null == key ? null : key === REACT_OPTIMISTIC_KEY ? REACT_OPTIMISTIC_KEY : "" + key,
			children,
			containerInfo,
			implementation
		};
	}
	var ReactSharedInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
	function getCrossOriginStringAs(as, input) {
		if ("font" === as) return "";
		if ("string" === typeof input) return "use-credentials" === input ? input : "";
	}
	exports.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE = Internals;
	exports.browser = function(reason) {
		return {
			$$typeof: REACT_RECOVERABLE_TYPE,
			_reason: reason
		};
	};
	exports.createPortal = function(children, container) {
		var key = 2 < arguments.length && void 0 !== arguments[2] ? arguments[2] : null;
		if (!container || 1 !== container.nodeType && 9 !== container.nodeType && 11 !== container.nodeType) throw Error(formatProdErrorMessage(299));
		return createPortal$1(children, container, null, key);
	};
	exports.flushSync = function(fn) {
		var previousTransition = ReactSharedInternals.T, previousUpdatePriority = Internals.p;
		try {
			if (ReactSharedInternals.T = null, Internals.p = 2, fn) return fn();
		} finally {
			ReactSharedInternals.T = previousTransition, Internals.p = previousUpdatePriority, Internals.d.f();
		}
	};
	exports.preconnect = function(href, options) {
		"string" === typeof href && (options ? (options = options.crossOrigin, options = "string" === typeof options ? "use-credentials" === options ? options : "" : void 0) : options = null, Internals.d.C(href, options));
	};
	exports.prefetchDNS = function(href) {
		"string" === typeof href && Internals.d.D(href);
	};
	exports.preinit = function(href, options) {
		if ("string" === typeof href && options && "string" === typeof options.as) {
			var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin), integrity = "string" === typeof options.integrity ? options.integrity : void 0, fetchPriority = "string" === typeof options.fetchPriority ? options.fetchPriority : void 0;
			"style" === as ? Internals.d.S(href, "string" === typeof options.precedence ? options.precedence : void 0, {
				crossOrigin,
				integrity,
				fetchPriority
			}) : "script" === as && Internals.d.X(href, {
				crossOrigin,
				integrity,
				fetchPriority,
				nonce: "string" === typeof options.nonce ? options.nonce : void 0
			});
		}
	};
	exports.preinitModule = function(href, options) {
		if ("string" === typeof href) if ("object" === typeof options && null !== options) {
			if (null == options.as || "script" === options.as) {
				var crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
				Internals.d.M(href, {
					crossOrigin,
					integrity: "string" === typeof options.integrity ? options.integrity : void 0,
					nonce: "string" === typeof options.nonce ? options.nonce : void 0,
					fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0
				});
			}
		} else options ?? Internals.d.M(href);
	};
	exports.preload = function(href, options) {
		if ("string" === typeof href && "object" === typeof options && null !== options && "string" === typeof options.as) {
			var as = options.as, crossOrigin = getCrossOriginStringAs(as, options.crossOrigin);
			Internals.d.L(href, as, {
				crossOrigin,
				integrity: "string" === typeof options.integrity ? options.integrity : void 0,
				nonce: "string" === typeof options.nonce ? options.nonce : void 0,
				type: "string" === typeof options.type ? options.type : void 0,
				fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0,
				referrerPolicy: "string" === typeof options.referrerPolicy ? options.referrerPolicy : void 0,
				imageSrcSet: "string" === typeof options.imageSrcSet ? options.imageSrcSet : void 0,
				imageSizes: "string" === typeof options.imageSizes ? options.imageSizes : void 0,
				media: "string" === typeof options.media ? options.media : void 0
			});
		}
	};
	exports.preloadModule = function(href, options) {
		if ("string" === typeof href) if (options) {
			var crossOrigin = getCrossOriginStringAs(options.as, options.crossOrigin);
			Internals.d.m(href, {
				as: "string" === typeof options.as && "script" !== options.as ? options.as : void 0,
				crossOrigin,
				integrity: "string" === typeof options.integrity ? options.integrity : void 0,
				nonce: "string" === typeof options.nonce ? options.nonce : void 0,
				fetchPriority: "string" === typeof options.fetchPriority ? options.fetchPriority : void 0
			});
		} else Internals.d.m(href);
	};
	exports.requestFormReset = function(form) {
		Internals.d.r(form);
	};
	exports.unstable_batchedUpdates = function(fn, a) {
		return fn(a);
	};
	exports.useFormState = function(action, initialState, permalink) {
		return ReactSharedInternals.H.useFormState(action, initialState, permalink);
	};
	exports.useFormStatus = function() {
		return ReactSharedInternals.H.useHostTransitionStatus();
	};
	exports.version = "19.3.1";
}));
// node_modules/react-dom/index.js
var require_react_dom = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	function checkDCE() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") return;
		try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
		} catch (err) {
			console.error(err);
		}
	}
	checkDCE();
	module.exports = require_react_dom_production();
}));
// node_modules/react-dom/cjs/react-dom-client.production.js
/**
* @license React
* react-dom-client.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_react_dom_client_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	var Scheduler = require_scheduler();
	var React = require_react();
	var ReactDOM = require_react_dom();
	function formatProdErrorMessage(code) {
		var url = "https://react.dev/errors/" + code;
		if (1 < arguments.length) {
			url += "?args[]=" + encodeURIComponent(arguments[1]);
			for (var i = 2; i < arguments.length; i++) url += "&args[]=" + encodeURIComponent(arguments[i]);
		}
		return "Minified React error #" + code + "; visit " + url + " for the full message or use the non-minified dev environment for full errors and additional helpful warnings.";
	}
	function isValidContainer(node) {
		return !(!node || 1 !== node.nodeType && 9 !== node.nodeType && 11 !== node.nodeType);
	}
	function getNearestMountedFiber(fiber) {
		for (var node = fiber, nextNode = node; nextNode && !nextNode.alternate;) node = nextNode, 0 !== (node.flags & 4098) && (fiber = node.return), nextNode = node.return;
		for (; node.return;) node = node.return;
		return 3 === node.tag ? fiber : null;
	}
	function getSuspenseInstanceFromFiber(fiber) {
		if (13 === fiber.tag) {
			var suspenseState = fiber.memoizedState;
			null === suspenseState && (fiber = fiber.alternate, null !== fiber && (suspenseState = fiber.memoizedState));
			if (null !== suspenseState) return suspenseState.dehydrated;
		}
		return null;
	}
	function getActivityInstanceFromFiber(fiber) {
		if (31 === fiber.tag) {
			var activityState = fiber.memoizedState;
			null === activityState && (fiber = fiber.alternate, null !== fiber && (activityState = fiber.memoizedState));
			if (null !== activityState) return activityState.dehydrated;
		}
		return null;
	}
	function assertIsMounted(fiber) {
		if (getNearestMountedFiber(fiber) !== fiber) throw Error(formatProdErrorMessage(188));
	}
	function findCurrentFiberUsingSlowPath(fiber) {
		var alternate = fiber.alternate;
		if (!alternate) {
			alternate = getNearestMountedFiber(fiber);
			if (null === alternate) throw Error(formatProdErrorMessage(188));
			return alternate !== fiber ? null : fiber;
		}
		for (var a = fiber, b = alternate;;) {
			var parentA = a.return;
			if (null === parentA) break;
			var parentB = parentA.alternate;
			if (null === parentB) {
				b = parentA.return;
				if (null !== b) {
					a = b;
					continue;
				}
				break;
			}
			if (parentA.child === parentB.child) {
				for (parentB = parentA.child; parentB;) {
					if (parentB === a) return assertIsMounted(parentA), fiber;
					if (parentB === b) return assertIsMounted(parentA), alternate;
					parentB = parentB.sibling;
				}
				throw Error(formatProdErrorMessage(188));
			}
			if (a.return !== b.return) a = parentA, b = parentB;
			else {
				for (var didFindChild = !1, child$0 = parentA.child; child$0;) {
					if (child$0 === a) {
						didFindChild = !0;
						a = parentA;
						b = parentB;
						break;
					}
					if (child$0 === b) {
						didFindChild = !0;
						b = parentA;
						a = parentB;
						break;
					}
					child$0 = child$0.sibling;
				}
				if (!didFindChild) {
					for (child$0 = parentB.child; child$0;) {
						if (child$0 === a) {
							didFindChild = !0;
							a = parentB;
							b = parentA;
							break;
						}
						if (child$0 === b) {
							didFindChild = !0;
							b = parentB;
							a = parentA;
							break;
						}
						child$0 = child$0.sibling;
					}
					if (!didFindChild) throw Error(formatProdErrorMessage(189));
				}
			}
			if (a.alternate !== b) throw Error(formatProdErrorMessage(190));
		}
		if (3 !== a.tag) throw Error(formatProdErrorMessage(188));
		return a.stateNode.current === a ? fiber : alternate;
	}
	function findCurrentHostFiberImpl(node) {
		var tag = node.tag;
		if (5 === tag || 26 === tag || 27 === tag || 6 === tag) return node;
		for (node = node.child; null !== node;) {
			tag = findCurrentHostFiberImpl(node);
			if (null !== tag) return tag;
			node = node.sibling;
		}
		return null;
	}
	function traverseVisibleInstancesAndTextInstances(child, searchWithinHosts, fn, a, b, c) {
		for (; null !== child;) {
			if ((5 === child.tag || 27 === child.tag || 6 === child.tag) && fn(child, a, b, c) || (22 !== child.tag || null === child.memoizedState) && (searchWithinHosts || 5 !== child.tag && 27 !== child.tag) && traverseVisibleInstancesAndTextInstances(child.child, searchWithinHosts, fn, a, b, c)) return !0;
			child = child.sibling;
		}
		return !1;
	}
	function getFragmentParentInstanceOrContainerFiber(fiber) {
		for (fiber = fiber.return; null !== fiber;) {
			if (3 === fiber.tag || 5 === fiber.tag || 27 === fiber.tag) return fiber;
			fiber = fiber.return;
		}
		return null;
	}
	function fiberIsPortaledIntoHost(fiber) {
		var foundPortalParent = !1;
		for (fiber = fiber.return; null !== fiber;) {
			4 === fiber.tag && (foundPortalParent = !0);
			if (3 === fiber.tag || 5 === fiber.tag || 27 === fiber.tag) break;
			fiber = fiber.return;
		}
		return foundPortalParent;
	}
	function getFragmentInstanceOrTextInstanceSiblings(fiber) {
		var result = [null, null], parentHostFiber = getFragmentParentInstanceOrContainerFiber(fiber);
		if (null === parentHostFiber) return result;
		findFragmentInstanceOrTextInstanceSiblings(result, fiber, parentHostFiber.child, { foundSelf: !1 });
		return result;
	}
	function findFragmentInstanceOrTextInstanceSiblings(result, self, child, state) {
		for (; null !== child;) {
			if (child === self) state.foundSelf = !0;
			else if (5 === child.tag || 27 === child.tag || 6 === child.tag) {
				if (state.foundSelf) return result[1] = child, !0;
				result[0] = child;
			} else if ((22 !== child.tag || null === child.memoizedState) && findFragmentInstanceOrTextInstanceSiblings(result, self, child.child, state)) return !0;
			child = child.sibling;
		}
		return !1;
	}
	function getInstanceFromHostFiber(fiber) {
		switch (fiber.tag) {
			case 5:
			case 27:
			case 6: return fiber.stateNode;
			case 3: return fiber.stateNode.containerInfo;
			default: throw Error(formatProdErrorMessage(559));
		}
	}
	var searchTarget = null;
	var searchBoundary = null;
	function isFiberPrecedingCheck(child, target, boundary) {
		return child === boundary ? !0 : child === target ? (searchTarget = child, !0) : !1;
	}
	function isFiberFollowingCheck(child, target, boundary) {
		return child === boundary ? (searchBoundary = child, !1) : child === target ? (null !== searchBoundary && (searchTarget = child), !0) : !1;
	}
	function getParentForFragmentAncestors(inst) {
		if (null === inst) return null;
		do
			inst = null === inst ? null : inst.return;
		while (inst && 5 !== inst.tag && 27 !== inst.tag && 3 !== inst.tag);
		return inst ? inst : null;
	}
	function getLowestCommonAncestor(instA, instB, getParent) {
		for (var depthA = 0, tempA = instA; tempA; tempA = getParent(tempA)) depthA++;
		tempA = 0;
		for (var tempB = instB; tempB; tempB = getParent(tempB)) tempA++;
		for (; 0 < depthA - tempA;) instA = getParent(instA), depthA--;
		for (; 0 < tempA - depthA;) instB = getParent(instB), tempA--;
		for (; depthA--;) {
			if (instA === instB || null !== instB && instA === instB.alternate) return instA;
			instA = getParent(instA);
			instB = getParent(instB);
		}
		return null;
	}
	var assign = Object.assign;
	var REACT_LEGACY_ELEMENT_TYPE = Symbol.for("react.element");
	var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
	var REACT_PORTAL_TYPE = Symbol.for("react.portal");
	var REACT_FRAGMENT_TYPE = Symbol.for("react.fragment");
	var REACT_STRICT_MODE_TYPE = Symbol.for("react.strict_mode");
	var REACT_PROFILER_TYPE = Symbol.for("react.profiler");
	var REACT_CONSUMER_TYPE = Symbol.for("react.consumer");
	var REACT_CONTEXT_TYPE = Symbol.for("react.context");
	var REACT_FORWARD_REF_TYPE = Symbol.for("react.forward_ref");
	var REACT_SUSPENSE_TYPE = Symbol.for("react.suspense");
	var REACT_SUSPENSE_LIST_TYPE = Symbol.for("react.suspense_list");
	var REACT_MEMO_TYPE = Symbol.for("react.memo");
	var REACT_LAZY_TYPE = Symbol.for("react.lazy");
	var REACT_ACTIVITY_TYPE = Symbol.for("react.activity");
	var REACT_LEGACY_HIDDEN_TYPE = Symbol.for("react.legacy_hidden");
	var REACT_MEMO_CACHE_SENTINEL = Symbol.for("react.memo_cache_sentinel");
	var REACT_VIEW_TRANSITION_TYPE = Symbol.for("react.view_transition");
	var REACT_RECOVERABLE_TYPE = Symbol.for("react.recoverable");
	var MAYBE_ITERATOR_SYMBOL = Symbol.iterator;
	function getIteratorFn(maybeIterable) {
		if (null === maybeIterable || "object" !== typeof maybeIterable) return null;
		maybeIterable = MAYBE_ITERATOR_SYMBOL && maybeIterable[MAYBE_ITERATOR_SYMBOL] || maybeIterable["@@iterator"];
		return "function" === typeof maybeIterable ? maybeIterable : null;
	}
	var REACT_CLIENT_REFERENCE = Symbol.for("react.client.reference");
	function getComponentNameFromType(type) {
		if (null == type) return null;
		if ("function" === typeof type) return type.$$typeof === REACT_CLIENT_REFERENCE ? null : type.displayName || type.name || null;
		if ("string" === typeof type) return type;
		switch (type) {
			case REACT_FRAGMENT_TYPE: return "Fragment";
			case REACT_PROFILER_TYPE: return "Profiler";
			case REACT_STRICT_MODE_TYPE: return "StrictMode";
			case REACT_SUSPENSE_TYPE: return "Suspense";
			case REACT_SUSPENSE_LIST_TYPE: return "SuspenseList";
			case REACT_ACTIVITY_TYPE: return "Activity";
			case REACT_VIEW_TRANSITION_TYPE: return "ViewTransition";
		}
		if ("object" === typeof type) switch (type.$$typeof) {
			case REACT_PORTAL_TYPE: return "Portal";
			case REACT_CONTEXT_TYPE: return type.displayName || "Context";
			case REACT_CONSUMER_TYPE: return (type._context.displayName || "Context") + ".Consumer";
			case REACT_FORWARD_REF_TYPE:
				var innerType = type.render;
				type = type.displayName;
				type || (type = innerType.displayName || innerType.name || "", type = "" !== type ? "ForwardRef(" + type + ")" : "ForwardRef");
				return type;
			case REACT_MEMO_TYPE: return innerType = type.displayName || null, null !== innerType ? innerType : getComponentNameFromType(type.type) || "Memo";
			case REACT_LAZY_TYPE:
				innerType = type._payload;
				type = type._init;
				try {
					return getComponentNameFromType(type(innerType));
				} catch (x) {}
		}
		return null;
	}
	var isArrayImpl = Array.isArray;
	var ReactSharedInternals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
	var ReactDOMSharedInternals = ReactDOM.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
	var sharedNotPendingObject = {
		pending: !1,
		data: null,
		method: null,
		action: null
	};
	var valueStack = [];
	var index = -1;
	function createCursor(defaultValue) {
		return { current: defaultValue };
	}
	function pop(cursor) {
		0 > index || (cursor.current = valueStack[index], valueStack[index] = null, index--);
	}
	function push(cursor, value) {
		index++;
		valueStack[index] = cursor.current;
		cursor.current = value;
	}
	var contextStackCursor = createCursor(null);
	var contextFiberStackCursor = createCursor(null);
	var rootInstanceStackCursor = createCursor(null);
	var hostTransitionProviderCursor = createCursor(null);
	function pushHostContainer(fiber, nextRootInstance) {
		push(rootInstanceStackCursor, nextRootInstance);
		push(contextFiberStackCursor, fiber);
		push(contextStackCursor, null);
		switch (nextRootInstance.nodeType) {
			case 9:
			case 11:
				fiber = (fiber = nextRootInstance.documentElement) ? (fiber = fiber.namespaceURI) ? getOwnHostContext(fiber) : 0 : 0;
				break;
			default: if (fiber = nextRootInstance.tagName, nextRootInstance = nextRootInstance.namespaceURI) nextRootInstance = getOwnHostContext(nextRootInstance), fiber = getChildHostContextProd(nextRootInstance, fiber);
			else switch (fiber) {
				case "svg":
					fiber = 1;
					break;
				case "math":
					fiber = 2;
					break;
				default: fiber = 0;
			}
		}
		pop(contextStackCursor);
		push(contextStackCursor, fiber);
	}
	function popHostContainer() {
		pop(contextStackCursor);
		pop(contextFiberStackCursor);
		pop(rootInstanceStackCursor);
	}
	function pushHostContext(fiber) {
		var stateHook = fiber.memoizedState;
		null !== stateHook && (HostTransitionContext._currentValue = stateHook.memoizedState, push(hostTransitionProviderCursor, fiber));
		stateHook = contextStackCursor.current;
		var JSCompiler_inline_result = getChildHostContextProd(stateHook, fiber.type);
		stateHook !== JSCompiler_inline_result && (push(contextFiberStackCursor, fiber), push(contextStackCursor, JSCompiler_inline_result));
	}
	function popHostContext(fiber) {
		contextFiberStackCursor.current === fiber && (pop(contextStackCursor), pop(contextFiberStackCursor));
		hostTransitionProviderCursor.current === fiber && (pop(hostTransitionProviderCursor), HostTransitionContext._currentValue = sharedNotPendingObject);
	}
	var prefix;
	var suffix;
	function describeBuiltInComponentFrame(name) {
		if (void 0 === prefix) try {
			throw Error();
		} catch (x) {
			var match = x.stack.trim().match(/\n( *(at )?)/);
			prefix = match && match[1] || "";
			suffix = -1 < x.stack.indexOf("\n    at") ? " (<anonymous>)" : -1 < x.stack.indexOf("@") ? "@unknown:0:0" : "";
		}
		return "\n" + prefix + name + suffix;
	}
	var reentry = !1;
	function describeNativeComponentFrame(fn, construct) {
		if (!fn || reentry) return "";
		reentry = !0;
		var previousPrepareStackTrace = Error.prepareStackTrace;
		Error.prepareStackTrace = void 0;
		try {
			var RunInRootFrame = { DetermineComponentFrameRoot: function() {
				try {
					if (construct) {
						var Fake = function() {
							throw Error();
						};
						Object.defineProperty(Fake.prototype, "props", { set: function() {
							throw Error();
						} });
						if ("object" === typeof Reflect && Reflect.construct) {
							try {
								Reflect.construct(Fake, []);
							} catch (x) {
								var control = x;
							}
							Reflect.construct(fn, [], Fake);
						} else {
							try {
								Fake.call();
							} catch (x$1) {
								control = x$1;
							}
							Fake = !1;
							try {
								var prevProps = Object.getOwnPropertyDescriptor(fn.prototype, "props");
								Object.defineProperty(fn.prototype, "props", {
									configurable: !0,
									set: function() {
										throw Error();
									}
								});
								Fake = !0;
								new fn();
							} finally {
								Fake && (void 0 !== prevProps ? Object.defineProperty(fn.prototype, "props", prevProps) : delete fn.prototype.props);
							}
						}
					} else {
						try {
							throw Error();
						} catch (x$2) {
							control = x$2;
						}
						(Fake = fn()) && "function" === typeof Fake.catch && Fake.catch(function() {});
					}
				} catch (sample) {
					if (sample && control && "string" === typeof sample.stack) return [sample.stack, control.stack];
				}
				return [null, null];
			} };
			RunInRootFrame.DetermineComponentFrameRoot.displayName = "DetermineComponentFrameRoot";
			var namePropDescriptor = Object.getOwnPropertyDescriptor(RunInRootFrame.DetermineComponentFrameRoot, "name");
			namePropDescriptor && namePropDescriptor.configurable && Object.defineProperty(RunInRootFrame.DetermineComponentFrameRoot, "name", { value: "DetermineComponentFrameRoot" });
			var _RunInRootFrame$Deter = RunInRootFrame.DetermineComponentFrameRoot(), sampleStack = _RunInRootFrame$Deter[0], controlStack = _RunInRootFrame$Deter[1];
			if (sampleStack && controlStack) {
				var sampleLines = sampleStack.split("\n"), controlLines = controlStack.split("\n");
				for (namePropDescriptor = RunInRootFrame = 0; RunInRootFrame < sampleLines.length && !sampleLines[RunInRootFrame].includes("DetermineComponentFrameRoot");) RunInRootFrame++;
				for (; namePropDescriptor < controlLines.length && !controlLines[namePropDescriptor].includes("DetermineComponentFrameRoot");) namePropDescriptor++;
				if (RunInRootFrame === sampleLines.length || namePropDescriptor === controlLines.length) for (RunInRootFrame = sampleLines.length - 1, namePropDescriptor = controlLines.length - 1; 1 <= RunInRootFrame && 0 <= namePropDescriptor && sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor];) namePropDescriptor--;
				for (; 1 <= RunInRootFrame && 0 <= namePropDescriptor; RunInRootFrame--, namePropDescriptor--) if (sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
					if (1 !== RunInRootFrame || 1 !== namePropDescriptor) do
						if (RunInRootFrame--, namePropDescriptor--, 0 > namePropDescriptor || sampleLines[RunInRootFrame] !== controlLines[namePropDescriptor]) {
							var frame = "\n" + sampleLines[RunInRootFrame].replace(" at new ", " at ");
							fn.displayName && frame.includes("<anonymous>") && (frame = frame.replace("<anonymous>", fn.displayName));
							return frame;
						}
					while (1 <= RunInRootFrame && 0 <= namePropDescriptor);
					break;
				}
			}
		} finally {
			reentry = !1, Error.prepareStackTrace = previousPrepareStackTrace;
		}
		return (previousPrepareStackTrace = fn ? fn.displayName || fn.name : "") ? describeBuiltInComponentFrame(previousPrepareStackTrace) : "";
	}
	function describeFiber(fiber, childFiber) {
		switch (fiber.tag) {
			case 26:
			case 27:
			case 5: return describeBuiltInComponentFrame(fiber.type);
			case 16: return describeBuiltInComponentFrame("Lazy");
			case 13: return fiber.child !== childFiber && null !== childFiber ? describeBuiltInComponentFrame("Suspense Fallback") : describeBuiltInComponentFrame("Suspense");
			case 19: return describeBuiltInComponentFrame("SuspenseList");
			case 0:
			case 15: return describeNativeComponentFrame(fiber.type, !1);
			case 11: return describeNativeComponentFrame(fiber.type.render, !1);
			case 1: return describeNativeComponentFrame(fiber.type, !0);
			case 31: return describeBuiltInComponentFrame("Activity");
			case 30: return describeBuiltInComponentFrame("ViewTransition");
			default: return "";
		}
	}
	function getStackByFiberInDevAndProd(workInProgress) {
		try {
			var info = "", previous = null;
			do
				info += describeFiber(workInProgress, previous), previous = workInProgress, workInProgress = workInProgress.return;
			while (workInProgress);
			return info;
		} catch (x) {
			return "\nError generating stack: " + x.message + "\n" + x.stack;
		}
	}
	var hasOwnProperty = Object.prototype.hasOwnProperty;
	var scheduleCallback$3 = Scheduler.unstable_scheduleCallback;
	var cancelCallback$1 = Scheduler.unstable_cancelCallback;
	var shouldYield = Scheduler.unstable_shouldYield;
	var requestPaint = Scheduler.unstable_requestPaint;
	var now = Scheduler.unstable_now;
	var getCurrentPriorityLevel = Scheduler.unstable_getCurrentPriorityLevel;
	var ImmediatePriority = Scheduler.unstable_ImmediatePriority;
	var UserBlockingPriority = Scheduler.unstable_UserBlockingPriority;
	var NormalPriority$1 = Scheduler.unstable_NormalPriority;
	var LowPriority = Scheduler.unstable_LowPriority;
	var IdlePriority = Scheduler.unstable_IdlePriority;
	var log$1 = Scheduler.log;
	var unstable_setDisableYieldValue = Scheduler.unstable_setDisableYieldValue;
	var rendererID = null;
	var injectedHook = null;
	function setIsStrictModeForDevtools(newIsStrictMode) {
		"function" === typeof log$1 && unstable_setDisableYieldValue(newIsStrictMode);
		if (injectedHook && "function" === typeof injectedHook.setStrictMode) try {
			injectedHook.setStrictMode(rendererID, newIsStrictMode);
		} catch (err) {}
	}
	var clz32 = Math.clz32 ? Math.clz32 : clz32Fallback;
	var log = Math.log;
	var LN2 = Math.LN2;
	function clz32Fallback(x) {
		x >>>= 0;
		return 0 === x ? 32 : 31 - (log(x) / LN2 | 0) | 0;
	}
	var nextTransitionUpdateLane = 256;
	var nextTransitionDeferredLane = 262144;
	var nextRetryLane = 4194304;
	function getHighestPriorityLanes(lanes) {
		var pendingSyncLanes = lanes & 42;
		if (0 !== pendingSyncLanes) return pendingSyncLanes;
		switch (lanes & -lanes) {
			case 1: return 1;
			case 2: return 2;
			case 4: return 4;
			case 8: return 8;
			case 16: return 16;
			case 32: return 32;
			case 64: return 64;
			case 128: return 128;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072: return lanes & -lanes;
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return lanes & 3932160;
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432: return lanes & 62914560;
			case 67108864: return 67108864;
			case 0x8000000: return 0x8000000;
			case 268435456: return 268435456;
			case 536870912: return 536870912;
			case 0x40000000: return 0;
			default: return lanes;
		}
	}
	function getNextLanes(root, wipLanes, rootHasPendingCommit) {
		var pendingLanes = root.pendingLanes;
		if (0 === pendingLanes) return 0;
		var nextLanes = 0, suspendedLanes = root.suspendedLanes, pingedLanes = root.pingedLanes;
		root = root.warmLanes;
		var nonIdlePendingLanes = pendingLanes & 0x7ffffff;
		0 !== nonIdlePendingLanes ? (pendingLanes = nonIdlePendingLanes & ~suspendedLanes, 0 !== pendingLanes ? nextLanes = getHighestPriorityLanes(pendingLanes) : (pingedLanes &= nonIdlePendingLanes, 0 !== pingedLanes ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = nonIdlePendingLanes & ~root, 0 !== rootHasPendingCommit && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))))) : (nonIdlePendingLanes = pendingLanes & ~suspendedLanes, 0 !== nonIdlePendingLanes ? nextLanes = getHighestPriorityLanes(nonIdlePendingLanes) : 0 !== pingedLanes ? nextLanes = getHighestPriorityLanes(pingedLanes) : rootHasPendingCommit || (rootHasPendingCommit = pendingLanes & ~root, 0 !== rootHasPendingCommit && (nextLanes = getHighestPriorityLanes(rootHasPendingCommit))));
		return 0 === nextLanes ? 0 : 0 !== wipLanes && wipLanes !== nextLanes && 0 === (wipLanes & suspendedLanes) && (suspendedLanes = nextLanes & -nextLanes, rootHasPendingCommit = wipLanes & -wipLanes, suspendedLanes >= rootHasPendingCommit || 32 === suspendedLanes && 0 !== (rootHasPendingCommit & 4194048)) ? wipLanes : nextLanes;
	}
	function checkIfRootIsPrerendering(root, renderLanes) {
		return 0 === (root.pendingLanes & ~(root.suspendedLanes & ~root.pingedLanes) & renderLanes);
	}
	function getEntangledLanes(root, renderLanes) {
		0 !== (renderLanes & 8) && (renderLanes |= renderLanes & 32);
		var allEntangledLanes = root.entangledLanes;
		if (0 !== allEntangledLanes) for (root = root.entanglements, allEntangledLanes &= renderLanes; 0 < allEntangledLanes;) {
			var index$4 = 31 - clz32(allEntangledLanes), lane = 1 << index$4;
			renderLanes |= root[index$4];
			allEntangledLanes &= ~lane;
		}
		return renderLanes;
	}
	function computeExpirationTime(lane, currentTime) {
		switch (lane) {
			case 1:
			case 2:
			case 4:
			case 8:
			case 64: return currentTime + 250;
			case 16:
			case 32:
			case 128:
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152: return currentTime + 5e3;
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432: return -1;
			case 67108864:
			case 0x8000000:
			case 268435456:
			case 536870912:
			case 0x40000000: return -1;
			default: return -1;
		}
	}
	function claimNextRetryLane() {
		var lane = nextRetryLane;
		nextRetryLane <<= 1;
		0 === (nextRetryLane & 62914560) && (nextRetryLane = 4194304);
		return lane;
	}
	function createLaneMap(initial) {
		for (var laneMap = [], i = 0; 31 > i; i++) laneMap.push(initial);
		return laneMap;
	}
	function markRootUpdated$1(root, updateLane) {
		root.pendingLanes |= updateLane;
		268435456 !== updateLane && (root.suspendedLanes = 0, root.pingedLanes = 0, root.warmLanes = 0);
	}
	function markRootFinished(root, finishedLanes, remainingLanes, spawnedLane, updatedLanes, suspendedRetryLanes) {
		var previouslyPendingLanes = root.pendingLanes;
		root.pendingLanes = remainingLanes;
		root.suspendedLanes = 0;
		root.pingedLanes = 0;
		root.warmLanes = 0;
		root.expiredLanes &= remainingLanes;
		root.entangledLanes &= remainingLanes;
		root.errorRecoveryDisabledLanes &= remainingLanes;
		root.shellSuspendCounter = 0;
		var entanglements = root.entanglements, expirationTimes = root.expirationTimes, hiddenUpdates = root.hiddenUpdates;
		for (remainingLanes = previouslyPendingLanes & ~remainingLanes; 0 < remainingLanes;) {
			var index$7 = 31 - clz32(remainingLanes), lane = 1 << index$7;
			entanglements[index$7] = 0;
			expirationTimes[index$7] = -1;
			var hiddenUpdatesForLane = hiddenUpdates[index$7];
			if (null !== hiddenUpdatesForLane) for (hiddenUpdates[index$7] = null, index$7 = 0; index$7 < hiddenUpdatesForLane.length; index$7++) {
				var update = hiddenUpdatesForLane[index$7];
				null !== update && (update.lane &= -536870913);
			}
			remainingLanes &= ~lane;
		}
		0 !== spawnedLane && markSpawnedDeferredLane(root, spawnedLane, 0);
		0 !== suspendedRetryLanes && 0 === updatedLanes && 0 !== root.tag && (root.suspendedLanes |= suspendedRetryLanes & ~(previouslyPendingLanes & ~finishedLanes));
	}
	function markSpawnedDeferredLane(root, spawnedLane, entangledLanes) {
		root.pendingLanes |= spawnedLane;
		root.suspendedLanes &= ~spawnedLane;
		var spawnedLaneIndex = 31 - clz32(spawnedLane);
		root.entangledLanes |= spawnedLane;
		root.entanglements[spawnedLaneIndex] = root.entanglements[spawnedLaneIndex] | 0x40000000 | entangledLanes & 261930;
	}
	function markRootEntangled(root, entangledLanes) {
		var rootEntangledLanes = root.entangledLanes |= entangledLanes;
		for (root = root.entanglements; rootEntangledLanes;) {
			var index$8 = 31 - clz32(rootEntangledLanes), lane = 1 << index$8;
			lane & entangledLanes | root[index$8] & entangledLanes && (root[index$8] |= entangledLanes);
			rootEntangledLanes &= ~lane;
		}
	}
	function getBumpedLaneForHydration(root, renderLanes) {
		var renderLane = renderLanes & -renderLanes;
		renderLane = 0 !== (renderLane & 42) ? 1 : getBumpedLaneForHydrationByLane(renderLane);
		return 0 !== (renderLane & (root.suspendedLanes | renderLanes)) ? 0 : renderLane;
	}
	function getBumpedLaneForHydrationByLane(lane) {
		switch (lane) {
			case 2:
				lane = 1;
				break;
			case 8:
				lane = 4;
				break;
			case 32:
				lane = 16;
				break;
			case 256:
			case 512:
			case 1024:
			case 2048:
			case 4096:
			case 8192:
			case 16384:
			case 32768:
			case 65536:
			case 131072:
			case 262144:
			case 524288:
			case 1048576:
			case 2097152:
			case 4194304:
			case 8388608:
			case 16777216:
			case 33554432:
				lane = 128;
				break;
			case 268435456:
				lane = 0x8000000;
				break;
			default: lane = 0;
		}
		return lane;
	}
	function lanesToEventPriority(lanes) {
		lanes &= -lanes;
		return 2 < lanes ? 8 < lanes ? 0 !== (lanes & 0x7ffffff) ? 32 : 268435456 : 8 : 2;
	}
	function resolveUpdatePriority() {
		var updatePriority = ReactDOMSharedInternals.p;
		if (0 !== updatePriority) return updatePriority;
		updatePriority = window.event;
		return void 0 === updatePriority ? 32 : getEventPriority(updatePriority.type);
	}
	function runWithPriority(priority, fn) {
		var previousPriority = ReactDOMSharedInternals.p;
		try {
			return ReactDOMSharedInternals.p = priority, fn();
		} finally {
			ReactDOMSharedInternals.p = previousPriority;
		}
	}
	var randomKey = Math.random().toString(36).slice(2);
	var internalInstanceKey = "__reactFiber$" + randomKey;
	var internalPropsKey = "__reactProps$" + randomKey;
	var internalContainerInstanceKey = "__reactContainer$" + randomKey;
	var internalEventHandlersKey = "__reactEvents$" + randomKey;
	var internalEventHandlerListenersKey = "__reactListeners$" + randomKey;
	var internalEventHandlesSetKey = "__reactHandles$" + randomKey;
	var internalRootNodeResourcesKey = "__reactResources$" + randomKey;
	var internalHoistableMarker = "__reactMarker$" + randomKey;
	var internalLoadPendingKey = "__reactLoad$" + randomKey;
	function detachDeletedInstance(node) {
		delete node[internalInstanceKey];
		delete node[internalPropsKey];
		delete node[internalEventHandlerListenersKey];
		delete node[internalEventHandlesSetKey];
	}
	function getClosestInstanceFromNode(targetNode) {
		var targetInst;
		if (targetInst = targetNode[internalInstanceKey]) return targetInst;
		for (var parentNode = targetNode.parentNode; parentNode;) {
			if (targetInst = parentNode[internalContainerInstanceKey] || parentNode[internalInstanceKey]) {
				parentNode = targetInst.alternate;
				if (null !== targetInst.child || null !== parentNode && null !== parentNode.child) for (targetNode = getParentHydrationBoundary(targetNode); null !== targetNode;) {
					if (parentNode = targetNode[internalInstanceKey]) return parentNode;
					targetNode = getParentHydrationBoundary(targetNode);
				}
				return targetInst;
			}
			targetNode = parentNode;
			parentNode = targetNode.parentNode;
		}
		return null;
	}
	function getInstanceFromNode(node) {
		if (node = node[internalInstanceKey] || node[internalContainerInstanceKey]) {
			var tag = node.tag;
			if (5 === tag || 6 === tag || 13 === tag || 31 === tag || 26 === tag || 27 === tag || 3 === tag) return node;
		}
		return null;
	}
	function getNodeFromInstance(inst) {
		var tag = inst.tag;
		if (5 === tag || 26 === tag || 27 === tag || 6 === tag) return inst.stateNode;
		throw Error(formatProdErrorMessage(33));
	}
	function getResourcesFromRoot(root) {
		var resources = root[internalRootNodeResourcesKey];
		resources || (resources = root[internalRootNodeResourcesKey] = {
			hoistableStyles: /* @__PURE__ */ new Map(),
			hoistableScripts: /* @__PURE__ */ new Map()
		});
		return resources;
	}
	function markNodeAsHoistable(node) {
		node[internalHoistableMarker] = !0;
	}
	function clearPendingLoadOnNode(node) {
		node[internalLoadPendingKey] = void 0;
	}
	var allNativeEvents = /* @__PURE__ */ new Set();
	var registrationNameDependencies = {};
	function registerTwoPhaseEvent(registrationName, dependencies) {
		registerDirectEvent(registrationName, dependencies);
		registerDirectEvent(registrationName + "Capture", dependencies);
	}
	function registerDirectEvent(registrationName, dependencies) {
		registrationNameDependencies[registrationName] = dependencies;
		for (registrationName = 0; registrationName < dependencies.length; registrationName++) allNativeEvents.add(dependencies[registrationName]);
	}
	var VALID_ATTRIBUTE_NAME_REGEX = RegExp("^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$");
	var illegalAttributeNameCache = {};
	var validatedAttributeNameCache = {};
	function isAttributeNameSafe(attributeName) {
		if (hasOwnProperty.call(validatedAttributeNameCache, attributeName)) return !0;
		if (hasOwnProperty.call(illegalAttributeNameCache, attributeName)) return !1;
		if (VALID_ATTRIBUTE_NAME_REGEX.test(attributeName)) return validatedAttributeNameCache[attributeName] = !0;
		illegalAttributeNameCache[attributeName] = !0;
		return !1;
	}
	var viewTransitionMutationContext = !1;
	function pushMutationContext() {
		var prev = viewTransitionMutationContext;
		viewTransitionMutationContext = !1;
		return prev;
	}
	function setValueForAttribute(node, name, value) {
		if (isAttributeNameSafe(name)) if (null === value) node.removeAttribute(name);
		else {
			switch (typeof value) {
				case "undefined":
				case "function":
				case "symbol":
					node.removeAttribute(name);
					return;
				case "boolean":
					var prefix$10 = name.toLowerCase().slice(0, 5);
					if ("data-" !== prefix$10 && "aria-" !== prefix$10) {
						node.removeAttribute(name);
						return;
					}
			}
			node.setAttribute(name, value);
		}
	}
	function setValueForKnownAttribute(node, name, value) {
		if (null === value) node.removeAttribute(name);
		else {
			switch (typeof value) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					node.removeAttribute(name);
					return;
			}
			node.setAttribute(name, value);
		}
	}
	function setValueForNamespacedAttribute(node, namespace, name, value) {
		if (null === value) node.removeAttribute(name);
		else {
			switch (typeof value) {
				case "undefined":
				case "function":
				case "symbol":
				case "boolean":
					node.removeAttribute(name);
					return;
			}
			node.setAttributeNS(namespace, name, value);
		}
	}
	function getToStringValue(value) {
		switch (typeof value) {
			case "bigint":
			case "boolean":
			case "number":
			case "string":
			case "undefined": return value;
			case "object": return value;
			default: return "";
		}
	}
	function isCheckable(elem) {
		var type = elem.type;
		return (elem = elem.nodeName) && "input" === elem.toLowerCase() && ("checkbox" === type || "radio" === type);
	}
	function trackValueOnNode(node, valueField, currentValue) {
		var descriptor = Object.getOwnPropertyDescriptor(node.constructor.prototype, valueField);
		if (!node.hasOwnProperty(valueField) && "undefined" !== typeof descriptor && "function" === typeof descriptor.get && "function" === typeof descriptor.set) {
			var get = descriptor.get, set = descriptor.set;
			Object.defineProperty(node, valueField, {
				configurable: !0,
				get: function() {
					return get.call(this);
				},
				set: function(value) {
					currentValue = "" + value;
					set.call(this, value);
				}
			});
			Object.defineProperty(node, valueField, { enumerable: descriptor.enumerable });
			return {
				getValue: function() {
					return currentValue;
				},
				setValue: function(value) {
					currentValue = "" + value;
				},
				stopTracking: function() {
					node._valueTracker = null;
					delete node[valueField];
				}
			};
		}
	}
	function track(node) {
		if (!node._valueTracker) {
			var valueField = isCheckable(node) ? "checked" : "value";
			node._valueTracker = trackValueOnNode(node, valueField, "" + node[valueField]);
		}
	}
	function updateValueIfChanged(node) {
		if (!node) return !1;
		var tracker = node._valueTracker;
		if (!tracker) return !0;
		var lastValue = tracker.getValue();
		var value = "";
		node && (value = isCheckable(node) ? node.checked ? "true" : "false" : node.value);
		node = value;
		return node !== lastValue ? (tracker.setValue(node), !0) : !1;
	}
	var escapeSelectorAttributeValueInsideDoubleQuotesRegex = /[\n"\\]/g;
	function escapeSelectorAttributeValueInsideDoubleQuotes(value) {
		return value.replace(escapeSelectorAttributeValueInsideDoubleQuotesRegex, function(ch) {
			return "\\" + ch.charCodeAt(0).toString(16) + " ";
		});
	}
	function updateInput(element, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name) {
		element.name = "";
		null != type && "function" !== typeof type && "symbol" !== typeof type && "boolean" !== typeof type ? element.type = type : element.removeAttribute("type");
		if (null != value) if ("number" === type) {
			if (0 === value && "" === element.value || element.value != value) element.value = "" + getToStringValue(value);
		} else element.value !== "" + getToStringValue(value) && (element.value = "" + getToStringValue(value));
		else "submit" !== type && "reset" !== type || element.removeAttribute("value");
		null != value ? "number" === type && element.value == value ? setDefaultValue(element, getToStringValue(element.value)) : setDefaultValue(element, getToStringValue(value)) : null != defaultValue ? setDefaultValue(element, getToStringValue(defaultValue)) : null != lastDefaultValue && element.removeAttribute("value");
		null == checked && null != defaultChecked && (element.defaultChecked = !!defaultChecked);
		null != checked && (element.checked = checked && "function" !== typeof checked && "symbol" !== typeof checked);
		null != name && "function" !== typeof name && "symbol" !== typeof name && "boolean" !== typeof name ? element.name = "" + getToStringValue(name) : element.removeAttribute("name");
	}
	function initInput(element, value, defaultValue, checked, defaultChecked, type, name, isHydrating) {
		null != type && "function" !== typeof type && "symbol" !== typeof type && "boolean" !== typeof type && (element.type = type);
		if (null != value || null != defaultValue) {
			if (!("submit" !== type && "reset" !== type || void 0 !== value && null !== value)) {
				track(element);
				return;
			}
			defaultValue = null != defaultValue ? "" + getToStringValue(defaultValue) : "";
			value = null != value ? "" + getToStringValue(value) : defaultValue;
			isHydrating || value === element.value || (element.value = value);
			element.defaultValue = value;
		}
		checked = null != checked ? checked : defaultChecked;
		checked = "function" !== typeof checked && "symbol" !== typeof checked && !!checked;
		element.checked = isHydrating ? element.checked : !!checked;
		element.defaultChecked = !!checked;
		null != name && "function" !== typeof name && "symbol" !== typeof name && "boolean" !== typeof name && (element.name = name);
		track(element);
	}
	function setDefaultValue(node, value) {
		node.defaultValue !== "" + value && (node.defaultValue = "" + value);
	}
	function updateOptions(node, multiple, propValue, setDefaultSelected) {
		node = node.options;
		if (multiple) {
			multiple = {};
			for (var i = 0; i < propValue.length; i++) multiple["$" + propValue[i]] = !0;
			for (propValue = 0; propValue < node.length; propValue++) i = multiple.hasOwnProperty("$" + node[propValue].value), node[propValue].selected !== i && (node[propValue].selected = i), i && setDefaultSelected && (node[propValue].defaultSelected = !0);
		} else {
			propValue = "" + getToStringValue(propValue);
			multiple = null;
			for (i = 0; i < node.length; i++) {
				if (node[i].value === propValue) {
					node[i].selected = !0;
					setDefaultSelected && (node[i].defaultSelected = !0);
					return;
				}
				null !== multiple || node[i].disabled || (multiple = node[i]);
			}
			null !== multiple && (multiple.selected = !0);
		}
	}
	function updateTextarea(element, value, defaultValue) {
		if (null != value && (value = "" + getToStringValue(value), value !== element.value && (element.value = value), null == defaultValue)) {
			element.defaultValue !== value && (element.defaultValue = value);
			return;
		}
		element.defaultValue = null != defaultValue ? "" + getToStringValue(defaultValue) : "";
	}
	function initTextarea(element, value, defaultValue, children) {
		if (null == value) {
			if (null != children) {
				if (null != defaultValue) throw Error(formatProdErrorMessage(92));
				if (isArrayImpl(children)) {
					if (1 < children.length) throw Error(formatProdErrorMessage(93));
					children = children[0];
				}
				defaultValue = children;
			}
			defaultValue ??= "";
			value = defaultValue;
		}
		defaultValue = getToStringValue(value);
		element.defaultValue = defaultValue;
		children = element.textContent;
		children === defaultValue && "" !== children && null !== children && (element.value = children);
		track(element);
	}
	function setTextContent(node, text) {
		if (text) {
			var firstChild = node.firstChild;
			if (firstChild && firstChild === node.lastChild && 3 === firstChild.nodeType) {
				firstChild.nodeValue = text;
				return;
			}
		}
		node.textContent = text;
	}
	var unitlessNumbers = new Set("animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(" "));
	function setValueForStyle(style, styleName, value) {
		var isCustomProperty = 0 === styleName.indexOf("--");
		null == value || "boolean" === typeof value || "" === value ? isCustomProperty ? style.setProperty(styleName, "") : "float" === styleName ? style.cssFloat = "" : style[styleName] = "" : isCustomProperty ? style.setProperty(styleName, value) : "number" !== typeof value || 0 === value || unitlessNumbers.has(styleName) ? "float" === styleName ? style.cssFloat = value : style[styleName] = ("" + value).trim() : style[styleName] = value + "px";
	}
	function setValueForStyles(node, styles, prevStyles) {
		if (null != styles && "object" !== typeof styles) throw Error(formatProdErrorMessage(62));
		node = node.style;
		if (null != prevStyles) {
			for (var styleName in prevStyles) !prevStyles.hasOwnProperty(styleName) || null != styles && styles.hasOwnProperty(styleName) || (0 === styleName.indexOf("--") ? node.setProperty(styleName, "") : "float" === styleName ? node.cssFloat = "" : node[styleName] = "", viewTransitionMutationContext = !0);
			for (var styleName$16 in styles) styleName = styles[styleName$16], styles.hasOwnProperty(styleName$16) && prevStyles[styleName$16] !== styleName && (setValueForStyle(node, styleName$16, styleName), viewTransitionMutationContext = !0);
		} else for (var styleName$17 in styles) styles.hasOwnProperty(styleName$17) && setValueForStyle(node, styleName$17, styles[styleName$17]);
	}
	function isCustomElement(tagName) {
		if (-1 === tagName.indexOf("-")) return !1;
		switch (tagName) {
			case "annotation-xml":
			case "color-profile":
			case "font-face":
			case "font-face-src":
			case "font-face-uri":
			case "font-face-format":
			case "font-face-name":
			case "missing-glyph": return !1;
			default: return !0;
		}
	}
	var aliases = /* @__PURE__ */ new Map([
		["acceptCharset", "accept-charset"],
		["htmlFor", "for"],
		["httpEquiv", "http-equiv"],
		["crossOrigin", "crossorigin"],
		["accentHeight", "accent-height"],
		["alignmentBaseline", "alignment-baseline"],
		["arabicForm", "arabic-form"],
		["baselineShift", "baseline-shift"],
		["capHeight", "cap-height"],
		["clipPath", "clip-path"],
		["clipRule", "clip-rule"],
		["colorInterpolation", "color-interpolation"],
		["colorInterpolationFilters", "color-interpolation-filters"],
		["colorProfile", "color-profile"],
		["colorRendering", "color-rendering"],
		["dominantBaseline", "dominant-baseline"],
		["enableBackground", "enable-background"],
		["fillOpacity", "fill-opacity"],
		["fillRule", "fill-rule"],
		["floodColor", "flood-color"],
		["floodOpacity", "flood-opacity"],
		["fontFamily", "font-family"],
		["fontSize", "font-size"],
		["fontSizeAdjust", "font-size-adjust"],
		["fontStretch", "font-stretch"],
		["fontStyle", "font-style"],
		["fontVariant", "font-variant"],
		["fontWeight", "font-weight"],
		["glyphName", "glyph-name"],
		["glyphOrientationHorizontal", "glyph-orientation-horizontal"],
		["glyphOrientationVertical", "glyph-orientation-vertical"],
		["horizAdvX", "horiz-adv-x"],
		["horizOriginX", "horiz-origin-x"],
		["imageRendering", "image-rendering"],
		["letterSpacing", "letter-spacing"],
		["lightingColor", "lighting-color"],
		["markerEnd", "marker-end"],
		["markerMid", "marker-mid"],
		["markerStart", "marker-start"],
		["maskType", "mask-type"],
		["overlinePosition", "overline-position"],
		["overlineThickness", "overline-thickness"],
		["paintOrder", "paint-order"],
		["panose-1", "panose-1"],
		["pointerEvents", "pointer-events"],
		["renderingIntent", "rendering-intent"],
		["shapeRendering", "shape-rendering"],
		["stopColor", "stop-color"],
		["stopOpacity", "stop-opacity"],
		["strikethroughPosition", "strikethrough-position"],
		["strikethroughThickness", "strikethrough-thickness"],
		["strokeDasharray", "stroke-dasharray"],
		["strokeDashoffset", "stroke-dashoffset"],
		["strokeLinecap", "stroke-linecap"],
		["strokeLinejoin", "stroke-linejoin"],
		["strokeMiterlimit", "stroke-miterlimit"],
		["strokeOpacity", "stroke-opacity"],
		["strokeWidth", "stroke-width"],
		["textAnchor", "text-anchor"],
		["textDecoration", "text-decoration"],
		["textRendering", "text-rendering"],
		["transformOrigin", "transform-origin"],
		["underlinePosition", "underline-position"],
		["underlineThickness", "underline-thickness"],
		["unicodeBidi", "unicode-bidi"],
		["unicodeRange", "unicode-range"],
		["unitsPerEm", "units-per-em"],
		["vAlphabetic", "v-alphabetic"],
		["vHanging", "v-hanging"],
		["vIdeographic", "v-ideographic"],
		["vMathematical", "v-mathematical"],
		["vectorEffect", "vector-effect"],
		["vertAdvY", "vert-adv-y"],
		["vertOriginX", "vert-origin-x"],
		["vertOriginY", "vert-origin-y"],
		["wordSpacing", "word-spacing"],
		["writingMode", "writing-mode"],
		["xmlnsXlink", "xmlns:xlink"],
		["xHeight", "x-height"]
	]);
	var isJavaScriptProtocol = /^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;
	function sanitizeURL(url) {
		return isJavaScriptProtocol.test("" + url) ? "javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')" : url;
	}
	function noop$1() {}
	var currentReplayingEvent = null;
	function getEventTarget(nativeEvent) {
		nativeEvent = nativeEvent.target || nativeEvent.srcElement || window;
		nativeEvent.correspondingUseElement && (nativeEvent = nativeEvent.correspondingUseElement);
		return 3 === nativeEvent.nodeType ? nativeEvent.parentNode : nativeEvent;
	}
	var restoreTarget = null;
	var restoreQueue = null;
	function restoreStateOfTarget(target) {
		var internalInstance = getInstanceFromNode(target);
		if (internalInstance && (target = internalInstance.stateNode)) {
			var props = target[internalPropsKey] || null;
			a: switch (target = internalInstance.stateNode, internalInstance.type) {
				case "input":
					updateInput(target, props.value, props.defaultValue, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name);
					internalInstance = props.name;
					if ("radio" === props.type && null != internalInstance) {
						for (props = target; props.parentNode;) props = props.parentNode;
						props = props.querySelectorAll("input[name=\"" + escapeSelectorAttributeValueInsideDoubleQuotes("" + internalInstance) + "\"][type=\"radio\"]");
						for (internalInstance = 0; internalInstance < props.length; internalInstance++) {
							var otherNode = props[internalInstance];
							if (otherNode !== target && otherNode.form === target.form) {
								var otherProps = otherNode[internalPropsKey] || null;
								if (!otherProps) throw Error(formatProdErrorMessage(90));
								updateInput(otherNode, otherProps.value, otherProps.defaultValue, otherProps.defaultValue, otherProps.checked, otherProps.defaultChecked, otherProps.type, otherProps.name);
							}
						}
						for (internalInstance = 0; internalInstance < props.length; internalInstance++) otherNode = props[internalInstance], otherNode.form === target.form && updateValueIfChanged(otherNode);
					}
					break a;
				case "textarea":
					updateTextarea(target, props.value, props.defaultValue);
					break a;
				case "select": internalInstance = props.value, null != internalInstance && updateOptions(target, !!props.multiple, internalInstance, !1);
			}
		}
	}
	var isInsideEventHandler = !1;
	function batchedUpdates$1(fn, a, b) {
		if (isInsideEventHandler) return fn(a, b);
		isInsideEventHandler = !0;
		try {
			return fn(a);
		} finally {
			if (isInsideEventHandler = !1, null !== restoreTarget || null !== restoreQueue) {
				if (flushSyncWork$1(), restoreTarget && (a = restoreTarget, fn = restoreQueue, restoreQueue = restoreTarget = null, restoreStateOfTarget(a), fn)) for (a = 0; a < fn.length; a++) restoreStateOfTarget(fn[a]);
			}
		}
	}
	function getListener(inst, registrationName) {
		var stateNode = inst.stateNode;
		if (null === stateNode) return null;
		var props = stateNode[internalPropsKey] || null;
		if (null === props) return null;
		stateNode = props[registrationName];
		a: switch (registrationName) {
			case "onClick":
			case "onClickCapture":
			case "onDoubleClick":
			case "onDoubleClickCapture":
			case "onMouseDown":
			case "onMouseDownCapture":
			case "onMouseMove":
			case "onMouseMoveCapture":
			case "onMouseUp":
			case "onMouseUpCapture":
			case "onMouseEnter":
				(props = !props.disabled) || (inst = inst.type, props = !("button" === inst || "input" === inst || "select" === inst || "textarea" === inst));
				inst = !props;
				break a;
			default: inst = !1;
		}
		if (inst) return null;
		if (stateNode && "function" !== typeof stateNode) throw Error(formatProdErrorMessage(231, registrationName, typeof stateNode));
		return stateNode;
	}
	var canUseDOM = !("undefined" === typeof window || "undefined" === typeof window.document || "undefined" === typeof window.document.createElement);
	var passiveBrowserEventsSupported = !1;
	if (canUseDOM) try {
		var options = {};
		Object.defineProperty(options, "passive", { get: function() {
			passiveBrowserEventsSupported = !0;
		} });
		window.addEventListener("test", options, options);
		window.removeEventListener("test", options, options);
	} catch (e) {
		passiveBrowserEventsSupported = !1;
	}
	var root = null;
	var startText = null;
	var fallbackText = null;
	function getData() {
		if (fallbackText) return fallbackText;
		var start, startValue = startText, startLength = startValue.length, end, endValue = "value" in root ? root.value : root.textContent, endLength = endValue.length;
		for (start = 0; start < startLength && startValue[start] === endValue[start]; start++);
		var minEnd = startLength - start;
		for (end = 1; end <= minEnd && startValue[startLength - end] === endValue[endLength - end]; end++);
		return fallbackText = endValue.slice(start, 1 < end ? 1 - end : void 0);
	}
	function getEventCharCode(nativeEvent) {
		var keyCode = nativeEvent.keyCode;
		"charCode" in nativeEvent ? (nativeEvent = nativeEvent.charCode, 0 === nativeEvent && 13 === keyCode && (nativeEvent = 13)) : nativeEvent = keyCode;
		10 === nativeEvent && (nativeEvent = 13);
		return 32 <= nativeEvent || 13 === nativeEvent ? nativeEvent : 0;
	}
	function functionThatReturnsTrue() {
		return !0;
	}
	function functionThatReturnsFalse() {
		return !1;
	}
	function createSyntheticEvent(Interface) {
		function SyntheticBaseEvent(reactName, reactEventType, targetInst, nativeEvent, nativeEventTarget) {
			this._reactName = reactName;
			this._targetInst = targetInst;
			this.type = reactEventType;
			this.nativeEvent = nativeEvent;
			this.target = nativeEventTarget;
			this.currentTarget = null;
			for (var propName in Interface) Interface.hasOwnProperty(propName) && (reactName = Interface[propName], this[propName] = reactName ? reactName(nativeEvent) : nativeEvent[propName]);
			this.isDefaultPrevented = (null != nativeEvent.defaultPrevented ? nativeEvent.defaultPrevented : !1 === nativeEvent.returnValue) ? functionThatReturnsTrue : functionThatReturnsFalse;
			this.isPropagationStopped = functionThatReturnsFalse;
			return this;
		}
		assign(SyntheticBaseEvent.prototype, {
			preventDefault: function() {
				this.defaultPrevented = !0;
				var event = this.nativeEvent;
				event && (event.preventDefault ? event.preventDefault() : "unknown" !== typeof event.returnValue && (event.returnValue = !1), this.isDefaultPrevented = functionThatReturnsTrue);
			},
			stopPropagation: function() {
				var event = this.nativeEvent;
				event && (event.stopPropagation ? event.stopPropagation() : "unknown" !== typeof event.cancelBubble && (event.cancelBubble = !0), this.isPropagationStopped = functionThatReturnsTrue);
			},
			persist: function() {},
			isPersistent: functionThatReturnsTrue
		});
		return SyntheticBaseEvent;
	}
	var EventInterface = {
		eventPhase: 0,
		bubbles: 0,
		cancelable: 0,
		timeStamp: function(event) {
			return event.timeStamp || Date.now();
		},
		defaultPrevented: 0,
		isTrusted: 0
	};
	var SyntheticEvent = createSyntheticEvent(EventInterface);
	var UIEventInterface = assign({}, EventInterface, {
		view: 0,
		detail: 0
	});
	var SyntheticUIEvent = createSyntheticEvent(UIEventInterface);
	var lastMovementX;
	var lastMovementY;
	var lastMouseEvent;
	var MouseEventInterface = assign({}, UIEventInterface, {
		screenX: 0,
		screenY: 0,
		clientX: 0,
		clientY: 0,
		pageX: 0,
		pageY: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		getModifierState: getEventModifierState,
		button: 0,
		buttons: 0,
		relatedTarget: function(event) {
			return void 0 === event.relatedTarget ? event.fromElement === event.srcElement ? event.toElement : event.fromElement : event.relatedTarget;
		},
		movementX: function(event) {
			if ("movementX" in event) return event.movementX;
			event !== lastMouseEvent && (lastMouseEvent && "mousemove" === event.type ? (lastMovementX = event.screenX - lastMouseEvent.screenX, lastMovementY = event.screenY - lastMouseEvent.screenY) : lastMovementY = lastMovementX = 0, lastMouseEvent = event);
			return lastMovementX;
		},
		movementY: function(event) {
			return "movementY" in event ? event.movementY : lastMovementY;
		}
	});
	var SyntheticMouseEvent = createSyntheticEvent(MouseEventInterface);
	var SyntheticDragEvent = createSyntheticEvent(assign({}, MouseEventInterface, { dataTransfer: 0 }));
	var SyntheticFocusEvent = createSyntheticEvent(assign({}, UIEventInterface, { relatedTarget: 0 }));
	var SyntheticAnimationEvent = createSyntheticEvent(assign({}, EventInterface, {
		animationName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	}));
	var SyntheticClipboardEvent = createSyntheticEvent(assign({}, EventInterface, { clipboardData: function(event) {
		return "clipboardData" in event ? event.clipboardData : window.clipboardData;
	} }));
	var SyntheticCompositionEvent = createSyntheticEvent(assign({}, EventInterface, { data: 0 }));
	var normalizeKey = {
		Esc: "Escape",
		Spacebar: " ",
		Left: "ArrowLeft",
		Up: "ArrowUp",
		Right: "ArrowRight",
		Down: "ArrowDown",
		Del: "Delete",
		Win: "OS",
		Menu: "ContextMenu",
		Apps: "ContextMenu",
		Scroll: "ScrollLock",
		MozPrintableKey: "Unidentified"
	};
	var translateToKey = {
		8: "Backspace",
		9: "Tab",
		12: "Clear",
		13: "Enter",
		16: "Shift",
		17: "Control",
		18: "Alt",
		19: "Pause",
		20: "CapsLock",
		27: "Escape",
		32: " ",
		33: "PageUp",
		34: "PageDown",
		35: "End",
		36: "Home",
		37: "ArrowLeft",
		38: "ArrowUp",
		39: "ArrowRight",
		40: "ArrowDown",
		45: "Insert",
		46: "Delete",
		112: "F1",
		113: "F2",
		114: "F3",
		115: "F4",
		116: "F5",
		117: "F6",
		118: "F7",
		119: "F8",
		120: "F9",
		121: "F10",
		122: "F11",
		123: "F12",
		144: "NumLock",
		145: "ScrollLock",
		224: "Meta"
	};
	var modifierKeyToProp = {
		Alt: "altKey",
		Control: "ctrlKey",
		Meta: "metaKey",
		Shift: "shiftKey"
	};
	function modifierStateGetter(keyArg) {
		var nativeEvent = this.nativeEvent;
		return nativeEvent.getModifierState ? nativeEvent.getModifierState(keyArg) : (keyArg = modifierKeyToProp[keyArg]) ? !!nativeEvent[keyArg] : !1;
	}
	function getEventModifierState() {
		return modifierStateGetter;
	}
	var SyntheticKeyboardEvent = createSyntheticEvent(assign({}, UIEventInterface, {
		key: function(nativeEvent) {
			if (nativeEvent.key) {
				var key = normalizeKey[nativeEvent.key] || nativeEvent.key;
				if ("Unidentified" !== key) return key;
			}
			return "keypress" === nativeEvent.type ? (nativeEvent = getEventCharCode(nativeEvent), 13 === nativeEvent ? "Enter" : String.fromCharCode(nativeEvent)) : "keydown" === nativeEvent.type || "keyup" === nativeEvent.type ? translateToKey[nativeEvent.keyCode] || "Unidentified" : "";
		},
		code: 0,
		location: 0,
		ctrlKey: 0,
		shiftKey: 0,
		altKey: 0,
		metaKey: 0,
		repeat: 0,
		locale: 0,
		getModifierState: getEventModifierState,
		charCode: function(event) {
			return "keypress" === event.type ? getEventCharCode(event) : 0;
		},
		keyCode: function(event) {
			return "keydown" === event.type || "keyup" === event.type ? event.keyCode : 0;
		},
		which: function(event) {
			return "keypress" === event.type ? getEventCharCode(event) : "keydown" === event.type || "keyup" === event.type ? event.keyCode : 0;
		}
	}));
	var SyntheticPointerEvent = createSyntheticEvent(assign({}, MouseEventInterface, {
		pointerId: 0,
		width: 0,
		height: 0,
		pressure: 0,
		tangentialPressure: 0,
		tiltX: 0,
		tiltY: 0,
		twist: 0,
		pointerType: 0,
		isPrimary: 0
	}));
	var SyntheticSubmitEvent = createSyntheticEvent(assign({}, EventInterface, { submitter: 0 }));
	var SyntheticTouchEvent = createSyntheticEvent(assign({}, UIEventInterface, {
		touches: 0,
		targetTouches: 0,
		changedTouches: 0,
		altKey: 0,
		metaKey: 0,
		ctrlKey: 0,
		shiftKey: 0,
		getModifierState: getEventModifierState
	}));
	var SyntheticTransitionEvent = createSyntheticEvent(assign({}, EventInterface, {
		propertyName: 0,
		elapsedTime: 0,
		pseudoElement: 0
	}));
	var SyntheticWheelEvent = createSyntheticEvent(assign({}, MouseEventInterface, {
		deltaX: function(event) {
			return "deltaX" in event ? event.deltaX : "wheelDeltaX" in event ? -event.wheelDeltaX : 0;
		},
		deltaY: function(event) {
			return "deltaY" in event ? event.deltaY : "wheelDeltaY" in event ? -event.wheelDeltaY : "wheelDelta" in event ? -event.wheelDelta : 0;
		},
		deltaZ: 0,
		deltaMode: 0
	}));
	var SyntheticToggleEvent = createSyntheticEvent(assign({}, EventInterface, {
		newState: 0,
		oldState: 0,
		source: 0
	}));
	var END_KEYCODES = [
		9,
		13,
		27,
		32
	];
	var canUseCompositionEvent = canUseDOM && "CompositionEvent" in window;
	var documentMode = null;
	canUseDOM && "documentMode" in document && (documentMode = document.documentMode);
	var canUseTextInputEvent = canUseDOM && "TextEvent" in window && !documentMode;
	var useFallbackCompositionData = canUseDOM && (!canUseCompositionEvent || documentMode && 8 < documentMode && 11 >= documentMode);
	var SPACEBAR_CHAR = String.fromCharCode(32);
	var hasSpaceKeypress = !1;
	function isFallbackCompositionEnd(domEventName, nativeEvent) {
		switch (domEventName) {
			case "keyup": return -1 !== END_KEYCODES.indexOf(nativeEvent.keyCode);
			case "keydown": return 229 !== nativeEvent.keyCode;
			case "keypress":
			case "mousedown":
			case "focusout": return !0;
			default: return !1;
		}
	}
	function getDataFromCustomEvent(nativeEvent) {
		nativeEvent = nativeEvent.detail;
		return "object" === typeof nativeEvent && "data" in nativeEvent ? nativeEvent.data : null;
	}
	var isComposing = !1;
	function getNativeBeforeInputChars(domEventName, nativeEvent) {
		switch (domEventName) {
			case "compositionend": return getDataFromCustomEvent(nativeEvent);
			case "keypress":
				if (32 !== nativeEvent.which) return null;
				hasSpaceKeypress = !0;
				return SPACEBAR_CHAR;
			case "textInput": return domEventName = nativeEvent.data, domEventName === SPACEBAR_CHAR && hasSpaceKeypress ? null : domEventName;
			default: return null;
		}
	}
	function getFallbackBeforeInputChars(domEventName, nativeEvent) {
		if (isComposing) return "compositionend" === domEventName || !canUseCompositionEvent && isFallbackCompositionEnd(domEventName, nativeEvent) ? (domEventName = getData(), fallbackText = startText = root = null, isComposing = !1, domEventName) : null;
		switch (domEventName) {
			case "paste": return null;
			case "keypress":
				if (!(nativeEvent.ctrlKey || nativeEvent.altKey || nativeEvent.metaKey) || nativeEvent.ctrlKey && nativeEvent.altKey) {
					if (nativeEvent.char && 1 < nativeEvent.char.length) return nativeEvent.char;
					if (nativeEvent.which) return String.fromCharCode(nativeEvent.which);
				}
				return null;
			case "compositionend": return useFallbackCompositionData && "ko" !== nativeEvent.locale ? null : nativeEvent.data;
			default: return null;
		}
	}
	var supportedInputTypes = {
		color: !0,
		date: !0,
		datetime: !0,
		"datetime-local": !0,
		email: !0,
		month: !0,
		number: !0,
		password: !0,
		range: !0,
		search: !0,
		tel: !0,
		text: !0,
		time: !0,
		url: !0,
		week: !0
	};
	function isTextInputElement(elem) {
		var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
		return "input" === nodeName ? !!supportedInputTypes[elem.type] : "textarea" === nodeName ? !0 : !1;
	}
	function createAndAccumulateChangeEvent(dispatchQueue, inst, nativeEvent, target) {
		restoreTarget ? restoreQueue ? restoreQueue.push(target) : restoreQueue = [target] : restoreTarget = target;
		inst = accumulateTwoPhaseListeners(inst, "onChange");
		0 < inst.length && (nativeEvent = new SyntheticEvent("onChange", "change", null, nativeEvent, target), dispatchQueue.push({
			event: nativeEvent,
			listeners: inst
		}));
	}
	var activeElement$1 = null;
	var activeElementInst$1 = null;
	function runEventInBatch(dispatchQueue) {
		processDispatchQueue(dispatchQueue, 0);
	}
	function getInstIfValueChanged(targetInst) {
		if (updateValueIfChanged(getNodeFromInstance(targetInst))) return targetInst;
	}
	function getTargetInstForChangeEvent(domEventName, targetInst) {
		if ("change" === domEventName) return targetInst;
	}
	var isInputEventSupported = !1;
	if (canUseDOM) {
		var JSCompiler_inline_result$jscomp$318;
		if (canUseDOM) {
			var isSupported$jscomp$inline_474 = "oninput" in document;
			if (!isSupported$jscomp$inline_474) {
				var element$jscomp$inline_475 = document.createElement("div");
				element$jscomp$inline_475.setAttribute("oninput", "return;");
				isSupported$jscomp$inline_474 = "function" === typeof element$jscomp$inline_475.oninput;
			}
			JSCompiler_inline_result$jscomp$318 = isSupported$jscomp$inline_474;
		} else JSCompiler_inline_result$jscomp$318 = !1;
		isInputEventSupported = JSCompiler_inline_result$jscomp$318 && (!document.documentMode || 9 < document.documentMode);
	}
	function stopWatchingForValueChange() {
		activeElement$1 && (activeElement$1.detachEvent("onpropertychange", handlePropertyChange), activeElementInst$1 = activeElement$1 = null);
	}
	function handlePropertyChange(nativeEvent) {
		if ("value" === nativeEvent.propertyName && getInstIfValueChanged(activeElementInst$1)) {
			var dispatchQueue = [];
			createAndAccumulateChangeEvent(dispatchQueue, activeElementInst$1, nativeEvent, getEventTarget(nativeEvent));
			batchedUpdates$1(runEventInBatch, dispatchQueue);
		}
	}
	function handleEventsForInputEventPolyfill(domEventName, target, targetInst) {
		"focusin" === domEventName ? (stopWatchingForValueChange(), activeElement$1 = target, activeElementInst$1 = targetInst, activeElement$1.attachEvent("onpropertychange", handlePropertyChange)) : "focusout" === domEventName && stopWatchingForValueChange();
	}
	function getTargetInstForInputEventPolyfill(domEventName) {
		if ("selectionchange" === domEventName || "keyup" === domEventName || "keydown" === domEventName) return getInstIfValueChanged(activeElementInst$1);
	}
	function getTargetInstForClickEvent(domEventName, targetInst) {
		if ("click" === domEventName) return getInstIfValueChanged(targetInst);
	}
	function getTargetInstForInputOrChangeEvent(domEventName, targetInst) {
		if ("input" === domEventName || "change" === domEventName) return getInstIfValueChanged(targetInst);
	}
	function is(x, y) {
		return x === y && (0 !== x || 1 / x === 1 / y) || x !== x && y !== y;
	}
	var objectIs = "function" === typeof Object.is ? Object.is : is;
	function shallowEqual(objA, objB) {
		if (objectIs(objA, objB)) return !0;
		if ("object" !== typeof objA || null === objA || "object" !== typeof objB || null === objB) return !1;
		var keysA = Object.keys(objA), keysB = Object.keys(objB);
		if (keysA.length !== keysB.length) return !1;
		for (keysB = 0; keysB < keysA.length; keysB++) {
			var currentKey = keysA[keysB];
			if (!hasOwnProperty.call(objB, currentKey) || !objectIs(objA[currentKey], objB[currentKey])) return !1;
		}
		return !0;
	}
	function getActiveElement(doc) {
		doc = doc || ("undefined" !== typeof document ? document : void 0);
		if ("undefined" === typeof doc) return null;
		try {
			return doc.activeElement || doc.body;
		} catch (e$20) {
			return doc.body;
		}
	}
	function getLeafNode(node) {
		for (; node && node.firstChild;) node = node.firstChild;
		return node;
	}
	function getNodeForCharacterOffset(root, offset) {
		var node = getLeafNode(root);
		root = 0;
		for (var nodeEnd; node;) {
			if (3 === node.nodeType) {
				nodeEnd = root + node.textContent.length;
				if (root <= offset && nodeEnd >= offset) return {
					node,
					offset: offset - root
				};
				root = nodeEnd;
			}
			a: {
				for (; node;) {
					if (node.nextSibling) {
						node = node.nextSibling;
						break a;
					}
					node = node.parentNode;
				}
				node = void 0;
			}
			node = getLeafNode(node);
		}
	}
	function containsNode(outerNode, innerNode) {
		return outerNode && innerNode ? outerNode === innerNode ? !0 : outerNode && 3 === outerNode.nodeType ? !1 : innerNode && 3 === innerNode.nodeType ? containsNode(outerNode, innerNode.parentNode) : "contains" in outerNode ? outerNode.contains(innerNode) : outerNode.compareDocumentPosition ? !!(outerNode.compareDocumentPosition(innerNode) & 16) : !1 : !1;
	}
	function getActiveElementDeep(containerInfo) {
		containerInfo = null != containerInfo && null != containerInfo.ownerDocument && null != containerInfo.ownerDocument.defaultView ? containerInfo.ownerDocument.defaultView : window;
		for (var element = getActiveElement(containerInfo.document); element instanceof containerInfo.HTMLIFrameElement;) {
			try {
				var JSCompiler_inline_result = "string" === typeof element.contentWindow.location.href;
			} catch (err) {
				JSCompiler_inline_result = !1;
			}
			if (JSCompiler_inline_result) containerInfo = element.contentWindow;
			else break;
			element = getActiveElement(containerInfo.document);
		}
		return element;
	}
	function hasSelectionCapabilities(elem) {
		var nodeName = elem && elem.nodeName && elem.nodeName.toLowerCase();
		return nodeName && ("input" === nodeName && ("text" === elem.type || "search" === elem.type || "tel" === elem.type || "url" === elem.type || "password" === elem.type) || "textarea" === nodeName || "true" === elem.contentEditable);
	}
	var skipSelectionChangeEvent = canUseDOM && "documentMode" in document && 11 >= document.documentMode;
	var activeElement = null;
	var activeElementInst = null;
	var lastSelection = null;
	var mouseDown = !1;
	function constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget) {
		var doc = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget.document : 9 === nativeEventTarget.nodeType ? nativeEventTarget : nativeEventTarget.ownerDocument;
		mouseDown || null == activeElement || activeElement !== getActiveElement(doc) || (doc = activeElement, "selectionStart" in doc && hasSelectionCapabilities(doc) ? doc = {
			start: doc.selectionStart,
			end: doc.selectionEnd
		} : (doc = (doc.ownerDocument && doc.ownerDocument.defaultView || window).getSelection(), doc = {
			anchorNode: doc.anchorNode,
			anchorOffset: doc.anchorOffset,
			focusNode: doc.focusNode,
			focusOffset: doc.focusOffset
		}), lastSelection && shallowEqual(lastSelection, doc) || (lastSelection = doc, doc = accumulateTwoPhaseListeners(activeElementInst, "onSelect"), 0 < doc.length && (nativeEvent = new SyntheticEvent("onSelect", "select", null, nativeEvent, nativeEventTarget), dispatchQueue.push({
			event: nativeEvent,
			listeners: doc
		}), nativeEvent.target = activeElement)));
	}
	function makePrefixMap(styleProp, eventName) {
		var prefixes = {};
		prefixes[styleProp.toLowerCase()] = eventName.toLowerCase();
		prefixes["Webkit" + styleProp] = "webkit" + eventName;
		prefixes["Moz" + styleProp] = "moz" + eventName;
		return prefixes;
	}
	var vendorPrefixes = {
		animationend: makePrefixMap("Animation", "AnimationEnd"),
		animationiteration: makePrefixMap("Animation", "AnimationIteration"),
		animationstart: makePrefixMap("Animation", "AnimationStart"),
		transitionrun: makePrefixMap("Transition", "TransitionRun"),
		transitionstart: makePrefixMap("Transition", "TransitionStart"),
		transitioncancel: makePrefixMap("Transition", "TransitionCancel"),
		transitionend: makePrefixMap("Transition", "TransitionEnd")
	};
	var prefixedEventNames = {};
	var style = {};
	canUseDOM && (style = document.createElement("div").style, "AnimationEvent" in window || (delete vendorPrefixes.animationend.animation, delete vendorPrefixes.animationiteration.animation, delete vendorPrefixes.animationstart.animation), "TransitionEvent" in window || delete vendorPrefixes.transitionend.transition);
	function getVendorPrefixedEventName(eventName) {
		if (prefixedEventNames[eventName]) return prefixedEventNames[eventName];
		if (!vendorPrefixes[eventName]) return eventName;
		var prefixMap = vendorPrefixes[eventName], styleProp;
		for (styleProp in prefixMap) if (prefixMap.hasOwnProperty(styleProp) && styleProp in style) return prefixedEventNames[eventName] = prefixMap[styleProp];
		return eventName;
	}
	var ANIMATION_END = getVendorPrefixedEventName("animationend");
	var ANIMATION_ITERATION = getVendorPrefixedEventName("animationiteration");
	var ANIMATION_START = getVendorPrefixedEventName("animationstart");
	var TRANSITION_RUN = getVendorPrefixedEventName("transitionrun");
	var TRANSITION_START = getVendorPrefixedEventName("transitionstart");
	var TRANSITION_CANCEL = getVendorPrefixedEventName("transitioncancel");
	var TRANSITION_END = getVendorPrefixedEventName("transitionend");
	var topLevelEventsToReactNames = /* @__PURE__ */ new Map();
	var simpleEventPluginEvents = "abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error fullscreenChange fullscreenError gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");
	simpleEventPluginEvents.push("scrollEnd");
	function registerSimpleEvent(domEventName, reactName) {
		topLevelEventsToReactNames.set(domEventName, reactName);
		registerTwoPhaseEvent(reactName, [domEventName]);
	}
	var globalClientIdCounter$1 = 0;
	function getViewTransitionName(props, instance) {
		if (null != props.name && "auto" !== props.name) return props.name;
		if (null !== instance.autoName) return instance.autoName;
		props = pendingEffectsRoot.identifierPrefix;
		var globalClientId = globalClientIdCounter$1++;
		props = "_" + props + "t_" + globalClientId.toString(32) + "_";
		return instance.autoName = props;
	}
	function getClassNameByType(classByType) {
		if (null == classByType || "string" === typeof classByType) return classByType;
		var className = null, activeTypes = pendingTransitionTypes;
		if (null !== activeTypes) for (var i = 0; i < activeTypes.length; i++) {
			var match = classByType[activeTypes[i]];
			if (null != match) {
				if ("none" === match) return "none";
				className = null == className ? match : className + (" " + match);
			}
		}
		return null == className ? classByType.default : className;
	}
	function getViewTransitionClassName(defaultClass, eventClass) {
		defaultClass = getClassNameByType(defaultClass);
		eventClass = getClassNameByType(eventClass);
		return null == eventClass ? "auto" === defaultClass ? null : defaultClass : "auto" === eventClass ? null : eventClass;
	}
	var reportGlobalError = "function" === typeof reportError ? reportError : function(error) {
		if ("object" === typeof window && "function" === typeof window.ErrorEvent) {
			var event = new window.ErrorEvent("error", {
				bubbles: !0,
				cancelable: !0,
				message: "object" === typeof error && null !== error && "string" === typeof error.message ? String(error.message) : String(error),
				error
			});
			if (!window.dispatchEvent(event)) return;
		} else if ("object" === typeof process && "function" === typeof process.emit) {
			process.emit("uncaughtException", error);
			return;
		}
		console.error(error);
	};
	var concurrentQueues = [];
	var concurrentQueuesIndex = 0;
	var concurrentlyUpdatedLanes = 0;
	function finishQueueingConcurrentUpdates() {
		for (var endIndex = concurrentQueuesIndex, i = concurrentlyUpdatedLanes = concurrentQueuesIndex = 0; i < endIndex;) {
			var fiber = concurrentQueues[i];
			concurrentQueues[i++] = null;
			var queue = concurrentQueues[i];
			concurrentQueues[i++] = null;
			var update = concurrentQueues[i];
			concurrentQueues[i++] = null;
			var lane = concurrentQueues[i];
			concurrentQueues[i++] = null;
			if (null !== queue && null !== update) {
				var pending = queue.pending;
				null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
				queue.pending = update;
			}
			0 !== lane && markUpdateLaneFromFiberToRoot(fiber, update, lane);
		}
	}
	function enqueueUpdate$1(fiber, queue, update, lane) {
		concurrentQueues[concurrentQueuesIndex++] = fiber;
		concurrentQueues[concurrentQueuesIndex++] = queue;
		concurrentQueues[concurrentQueuesIndex++] = update;
		concurrentQueues[concurrentQueuesIndex++] = lane;
		concurrentlyUpdatedLanes |= lane;
		fiber.lanes |= lane;
		fiber = fiber.alternate;
		null !== fiber && (fiber.lanes |= lane);
	}
	function enqueueConcurrentHookUpdate(fiber, queue, update, lane) {
		enqueueUpdate$1(fiber, queue, update, lane);
		return getRootForUpdatedFiber(fiber);
	}
	function enqueueConcurrentRenderForLane(fiber, lane) {
		enqueueUpdate$1(fiber, null, null, lane);
		return getRootForUpdatedFiber(fiber);
	}
	function markUpdateLaneFromFiberToRoot(sourceFiber, update, lane) {
		sourceFiber.lanes |= lane;
		var alternate = sourceFiber.alternate;
		null !== alternate && (alternate.lanes |= lane);
		for (var isHidden = !1, parent = sourceFiber.return; null !== parent;) parent.childLanes |= lane, alternate = parent.alternate, null !== alternate && (alternate.childLanes |= lane), 22 === parent.tag && (sourceFiber = parent.stateNode, null === sourceFiber || sourceFiber._visibility & 1 || (isHidden = !0)), sourceFiber = parent, parent = parent.return;
		return 3 === sourceFiber.tag ? (parent = sourceFiber.stateNode, isHidden && null !== update && (isHidden = 31 - clz32(lane), sourceFiber = parent.hiddenUpdates, alternate = sourceFiber[isHidden], null === alternate ? sourceFiber[isHidden] = [update] : alternate.push(update), update.lane = lane | 536870912), parent) : null;
	}
	function getRootForUpdatedFiber(sourceFiber) {
		if (50 < nestedUpdateCount) throw nestedUpdateCount = 0, rootWithNestedUpdates = null, Error(formatProdErrorMessage(185));
		for (var parent = sourceFiber.return; null !== parent;) sourceFiber = parent, parent = sourceFiber.return;
		return 3 === sourceFiber.tag ? sourceFiber.stateNode : null;
	}
	var emptyContextObject = {};
	function FiberNode(tag, pendingProps, key, mode) {
		this.tag = tag;
		this.key = key;
		this.sibling = this.child = this.return = this.stateNode = this.type = this.elementType = null;
		this.index = 0;
		this.refCleanup = this.ref = null;
		this.pendingProps = pendingProps;
		this.dependencies = this.memoizedState = this.updateQueue = this.memoizedProps = null;
		this.mode = mode;
		this.subtreeFlags = this.flags = 0;
		this.deletions = null;
		this.childLanes = this.lanes = 0;
		this.alternate = null;
	}
	function createFiberImplClass(tag, pendingProps, key, mode) {
		return new FiberNode(tag, pendingProps, key, mode);
	}
	function shouldConstruct(Component) {
		Component = Component.prototype;
		return !(!Component || !Component.isReactComponent);
	}
	function createWorkInProgress(current, pendingProps) {
		var workInProgress = current.alternate;
		null === workInProgress ? (workInProgress = createFiberImplClass(current.tag, pendingProps, current.key, current.mode), workInProgress.elementType = current.elementType, workInProgress.type = current.type, workInProgress.stateNode = current.stateNode, workInProgress.alternate = current, current.alternate = workInProgress) : (workInProgress.pendingProps = pendingProps, workInProgress.type = current.type, workInProgress.flags = 0, workInProgress.subtreeFlags = 0, workInProgress.deletions = null);
		workInProgress.flags = current.flags & 0x47f00000;
		workInProgress.childLanes = current.childLanes;
		workInProgress.lanes = current.lanes;
		workInProgress.child = current.child;
		workInProgress.memoizedProps = current.memoizedProps;
		workInProgress.memoizedState = current.memoizedState;
		workInProgress.updateQueue = current.updateQueue;
		pendingProps = current.dependencies;
		workInProgress.dependencies = null === pendingProps ? null : {
			lanes: pendingProps.lanes,
			firstContext: pendingProps.firstContext
		};
		workInProgress.sibling = current.sibling;
		workInProgress.index = current.index;
		workInProgress.ref = current.ref;
		workInProgress.refCleanup = current.refCleanup;
		return workInProgress;
	}
	function resetWorkInProgress(workInProgress, renderLanes) {
		workInProgress.flags &= 0x47f00002;
		var current = workInProgress.alternate;
		null === current ? (workInProgress.childLanes = 0, workInProgress.lanes = renderLanes, workInProgress.child = null, workInProgress.subtreeFlags = 0, workInProgress.memoizedProps = null, workInProgress.memoizedState = null, workInProgress.updateQueue = null, workInProgress.dependencies = null, workInProgress.stateNode = null) : (workInProgress.childLanes = current.childLanes, workInProgress.lanes = current.lanes, workInProgress.child = current.child, workInProgress.subtreeFlags = 0, workInProgress.deletions = null, workInProgress.memoizedProps = current.memoizedProps, workInProgress.memoizedState = current.memoizedState, workInProgress.updateQueue = current.updateQueue, workInProgress.type = current.type, renderLanes = current.dependencies, workInProgress.dependencies = null === renderLanes ? null : {
			lanes: renderLanes.lanes,
			firstContext: renderLanes.firstContext
		});
		return workInProgress;
	}
	function createFiberFromTypeAndProps(type, key, pendingProps, owner, mode, lanes) {
		var fiberTag = 0;
		owner = type;
		if ("function" === typeof owner) shouldConstruct(owner) && (fiberTag = 1);
		else if ("string" === typeof owner) fiberTag = isHostHoistableType(type, pendingProps, contextStackCursor.current) ? 26 : "html" === type || "head" === type || "body" === type ? 27 : 5;
		else a: switch (owner) {
			case REACT_ACTIVITY_TYPE: return type = createFiberImplClass(31, pendingProps, key, mode), type.elementType = REACT_ACTIVITY_TYPE, type.lanes = lanes, type;
			case REACT_FRAGMENT_TYPE: return createFiberFromFragment(pendingProps.children, mode, lanes, key);
			case REACT_STRICT_MODE_TYPE:
				fiberTag = 8;
				mode |= 24;
				break;
			case REACT_PROFILER_TYPE: return type = createFiberImplClass(12, pendingProps, key, mode | 2), type.elementType = REACT_PROFILER_TYPE, type.lanes = lanes, type;
			case REACT_SUSPENSE_TYPE: return type = createFiberImplClass(13, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_TYPE, type.lanes = lanes, type;
			case REACT_SUSPENSE_LIST_TYPE: return type = createFiberImplClass(19, pendingProps, key, mode), type.elementType = REACT_SUSPENSE_LIST_TYPE, type.lanes = lanes, type;
			case REACT_LEGACY_HIDDEN_TYPE:
			case REACT_VIEW_TRANSITION_TYPE: return type = mode | 32, type = createFiberImplClass(30, pendingProps, key, type), type.elementType = REACT_VIEW_TRANSITION_TYPE, type.lanes = lanes, type.stateNode = {
				autoName: null,
				paired: null,
				clones: null,
				ref: null
			}, type;
			default:
				if ("object" === typeof owner && null !== owner) switch (owner.$$typeof) {
					case REACT_CONTEXT_TYPE:
						fiberTag = 10;
						break a;
					case REACT_CONSUMER_TYPE:
						fiberTag = 9;
						break a;
					case REACT_FORWARD_REF_TYPE:
						fiberTag = 11;
						break a;
					case REACT_MEMO_TYPE:
						fiberTag = 14;
						break a;
					case REACT_LAZY_TYPE:
						fiberTag = 16;
						owner = null;
						break a;
				}
				fiberTag = 29;
				pendingProps = Error(formatProdErrorMessage(130, null === type ? "null" : typeof type, ""));
				owner = null;
		}
		key = createFiberImplClass(fiberTag, pendingProps, key, mode);
		key.elementType = type;
		key.type = owner;
		key.lanes = lanes;
		return key;
	}
	function createFiberFromFragment(elements, mode, lanes, key) {
		elements = createFiberImplClass(7, elements, key, mode);
		elements.lanes = lanes;
		return elements;
	}
	function createFiberFromText(content, mode, lanes) {
		content = createFiberImplClass(6, content, null, mode);
		content.lanes = lanes;
		return content;
	}
	function createFiberFromDehydratedFragment(dehydratedNode) {
		var fiber = createFiberImplClass(18, null, null, 0);
		fiber.stateNode = dehydratedNode;
		return fiber;
	}
	function createFiberFromPortal(portal, mode, lanes) {
		mode = createFiberImplClass(4, null !== portal.children ? portal.children : [], portal.key, mode);
		mode.lanes = lanes;
		mode.stateNode = {
			containerInfo: portal.containerInfo,
			pendingChildren: null,
			implementation: portal.implementation
		};
		return mode;
	}
	var CapturedStacks = /* @__PURE__ */ new WeakMap();
	function createCapturedValueAtFiber(value, source) {
		if ("object" === typeof value && null !== value) {
			var existing = CapturedStacks.get(value);
			if (void 0 !== existing) return existing;
			source = {
				value,
				source,
				stack: getStackByFiberInDevAndProd(source)
			};
			CapturedStacks.set(value, source);
			return source;
		}
		return {
			value,
			source,
			stack: getStackByFiberInDevAndProd(source)
		};
	}
	var forkStack = [];
	var forkStackIndex = 0;
	var treeForkProvider = null;
	var treeForkCount = 0;
	var idStack = [];
	var idStackIndex = 0;
	var treeContextProvider = null;
	var treeContextId = 1;
	var treeContextOverflow = "";
	function pushTreeFork(workInProgress, totalChildren) {
		forkStack[forkStackIndex++] = treeForkCount;
		forkStack[forkStackIndex++] = treeForkProvider;
		treeForkProvider = workInProgress;
		treeForkCount = totalChildren;
	}
	function pushTreeId(workInProgress, totalChildren, index) {
		idStack[idStackIndex++] = treeContextId;
		idStack[idStackIndex++] = treeContextOverflow;
		idStack[idStackIndex++] = treeContextProvider;
		treeContextProvider = workInProgress;
		var baseIdWithLeadingBit = treeContextId;
		workInProgress = treeContextOverflow;
		var baseLength = 32 - clz32(baseIdWithLeadingBit) - 1;
		baseIdWithLeadingBit &= ~(1 << baseLength);
		index += 1;
		var length = 32 - clz32(totalChildren) + baseLength;
		if (30 < length) {
			var numberOfOverflowBits = baseLength - baseLength % 5;
			length = (baseIdWithLeadingBit & (1 << numberOfOverflowBits) - 1).toString(32);
			baseIdWithLeadingBit >>= numberOfOverflowBits;
			baseLength -= numberOfOverflowBits;
			treeContextId = 1 << 32 - clz32(totalChildren) + baseLength | index << baseLength | baseIdWithLeadingBit;
			treeContextOverflow = length + workInProgress;
		} else treeContextId = 1 << length | index << baseLength | baseIdWithLeadingBit, treeContextOverflow = workInProgress;
	}
	function pushMaterializedTreeId(workInProgress) {
		null !== workInProgress.return && (pushTreeFork(workInProgress, 1), pushTreeId(workInProgress, 1, 0));
	}
	function popTreeContext(workInProgress) {
		for (; workInProgress === treeForkProvider;) treeForkProvider = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null, treeForkCount = forkStack[--forkStackIndex], forkStack[forkStackIndex] = null;
		for (; workInProgress === treeContextProvider;) treeContextProvider = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextOverflow = idStack[--idStackIndex], idStack[idStackIndex] = null, treeContextId = idStack[--idStackIndex], idStack[idStackIndex] = null;
	}
	function restoreSuspendedTreeContext(workInProgress, suspendedContext) {
		idStack[idStackIndex++] = treeContextId;
		idStack[idStackIndex++] = treeContextOverflow;
		idStack[idStackIndex++] = treeContextProvider;
		treeContextId = suspendedContext.id;
		treeContextOverflow = suspendedContext.overflow;
		treeContextProvider = workInProgress;
	}
	var hydrationParentFiber = null;
	var nextHydratableInstance = null;
	var isHydrating = !1;
	var hydrationErrors = null;
	var rootOrSingletonContext = !1;
	var HydrationMismatchException = Error(formatProdErrorMessage(519));
	function throwOnHydrationMismatch(fiber) {
		queueHydrationError(createCapturedValueAtFiber(Error(formatProdErrorMessage(418, 1 < arguments.length && void 0 !== arguments[1] && arguments[1] ? "text" : "HTML", "")), fiber));
		throw HydrationMismatchException;
	}
	function prepareToHydrateHostInstance(fiber) {
		var instance = fiber.stateNode, type = fiber.type, props = fiber.memoizedProps;
		instance[internalInstanceKey] = fiber;
		instance[internalPropsKey] = props;
		switch (type) {
			case "dialog":
				listenToNonDelegatedEvent("cancel", instance);
				listenToNonDelegatedEvent("close", instance);
				break;
			case "iframe":
			case "object":
			case "embed":
				listenToNonDelegatedEvent("load", instance);
				break;
			case "video":
			case "audio":
				for (type = 0; type < mediaEventTypes.length; type++) listenToNonDelegatedEvent(mediaEventTypes[type], instance);
				break;
			case "source":
				listenToNonDelegatedEvent("error", instance);
				break;
			case "img":
			case "image":
			case "link":
				listenToNonDelegatedEvent("error", instance);
				listenToNonDelegatedEvent("load", instance);
				break;
			case "details":
				listenToNonDelegatedEvent("toggle", instance);
				break;
			case "input":
				listenToNonDelegatedEvent("invalid", instance);
				initInput(instance, props.value, props.defaultValue, props.checked, props.defaultChecked, props.type, props.name, !0);
				break;
			case "select":
				listenToNonDelegatedEvent("invalid", instance);
				break;
			case "textarea": listenToNonDelegatedEvent("invalid", instance), initTextarea(instance, props.value, props.defaultValue, props.children);
		}
		type = props.children;
		"string" !== typeof type && "number" !== typeof type && "bigint" !== typeof type || instance.textContent === "" + type || !0 === props.suppressHydrationWarning || checkForUnmatchedText(instance.textContent, type) ? (null != props.popover && (listenToNonDelegatedEvent("beforetoggle", instance), listenToNonDelegatedEvent("toggle", instance)), null != props.onScroll && listenToNonDelegatedEvent("scroll", instance), null != props.onScrollEnd && listenToNonDelegatedEvent("scrollend", instance), null != props.onClick && (instance.onclick = noop$1), instance = !0) : instance = !1;
		instance || throwOnHydrationMismatch(fiber, !0);
	}
	function popToNextHostParent(fiber) {
		for (hydrationParentFiber = fiber.return; hydrationParentFiber;) switch (hydrationParentFiber.tag) {
			case 5:
			case 31:
			case 13:
				rootOrSingletonContext = !1;
				return;
			case 27:
			case 3:
				rootOrSingletonContext = !0;
				return;
			default: hydrationParentFiber = hydrationParentFiber.return;
		}
	}
	function popHydrationState(fiber) {
		if (fiber !== hydrationParentFiber) return !1;
		if (!isHydrating) return popToNextHostParent(fiber), isHydrating = !0, !1;
		var tag = fiber.tag, JSCompiler_temp;
		if (JSCompiler_temp = 3 !== tag && 27 !== tag) {
			if (JSCompiler_temp = 5 === tag) JSCompiler_temp = fiber.type, JSCompiler_temp = !("form" !== JSCompiler_temp && "button" !== JSCompiler_temp) || shouldSetTextContent(fiber.type, fiber.memoizedProps);
			JSCompiler_temp = !JSCompiler_temp;
		}
		JSCompiler_temp && nextHydratableInstance && throwOnHydrationMismatch(fiber);
		popToNextHostParent(fiber);
		if (13 === tag) {
			fiber = fiber.memoizedState;
			fiber = null !== fiber ? fiber.dehydrated : null;
			if (!fiber) throw Error(formatProdErrorMessage(317));
			nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
		} else if (31 === tag) {
			fiber = fiber.memoizedState;
			fiber = null !== fiber ? fiber.dehydrated : null;
			if (!fiber) throw Error(formatProdErrorMessage(317));
			nextHydratableInstance = getNextHydratableInstanceAfterHydrationBoundary(fiber);
		} else 27 === tag ? (tag = nextHydratableInstance, isSingletonScope(fiber.type) ? (fiber = previousHydratableOnEnteringScopedSingleton, previousHydratableOnEnteringScopedSingleton = null, nextHydratableInstance = fiber) : nextHydratableInstance = tag) : nextHydratableInstance = hydrationParentFiber ? getNextHydratable(fiber.stateNode.nextSibling) : null;
		return !0;
	}
	function resetHydrationState() {
		nextHydratableInstance = hydrationParentFiber = null;
		isHydrating = !1;
	}
	function upgradeHydrationErrorsToRecoverable() {
		var queuedErrors = hydrationErrors;
		null !== queuedErrors && (null === workInProgressRootRecoverableErrors ? workInProgressRootRecoverableErrors = queuedErrors : workInProgressRootRecoverableErrors.push.apply(workInProgressRootRecoverableErrors, queuedErrors), hydrationErrors = null);
		return queuedErrors;
	}
	function queueHydrationError(error) {
		null === hydrationErrors ? hydrationErrors = [error] : hydrationErrors.push(error);
	}
	var valueCursor = createCursor(null);
	var currentlyRenderingFiber$1 = null;
	var lastContextDependency = null;
	function pushProvider(providerFiber, context, nextValue) {
		push(valueCursor, context._currentValue);
		context._currentValue = nextValue;
	}
	function popProvider(context) {
		context._currentValue = valueCursor.current;
		pop(valueCursor);
	}
	function scheduleContextWorkOnParentPath(parent, renderLanes, propagationRoot) {
		for (; null !== parent;) {
			var alternate = parent.alternate;
			(parent.childLanes & renderLanes) !== renderLanes ? (parent.childLanes |= renderLanes, null !== alternate && (alternate.childLanes |= renderLanes)) : null !== alternate && (alternate.childLanes & renderLanes) !== renderLanes && (alternate.childLanes |= renderLanes);
			if (parent === propagationRoot) break;
			parent = parent.return;
		}
	}
	function propagateContextChanges(workInProgress, contexts, renderLanes, forcePropagateEntireTree) {
		var fiber = workInProgress.child;
		null !== fiber && (fiber.return = workInProgress);
		for (; null !== fiber;) {
			var list = fiber.dependencies;
			if (null !== list) {
				var nextFiber = fiber.child;
				list = list.firstContext;
				a: for (; null !== list;) {
					var dependency = list;
					list = fiber;
					for (var i = 0; i < contexts.length; i++) if (dependency.context === contexts[i]) {
						list.lanes |= renderLanes;
						dependency = list.alternate;
						null !== dependency && (dependency.lanes |= renderLanes);
						scheduleContextWorkOnParentPath(list.return, renderLanes, workInProgress);
						forcePropagateEntireTree || (nextFiber = null);
						break a;
					}
					list = dependency.next;
				}
			} else if (18 === fiber.tag) {
				nextFiber = fiber.return;
				if (null === nextFiber) throw Error(formatProdErrorMessage(341));
				nextFiber.lanes |= renderLanes;
				list = nextFiber.alternate;
				null !== list && (list.lanes |= renderLanes);
				scheduleContextWorkOnParentPath(nextFiber, renderLanes, workInProgress);
				nextFiber = null;
			} else 13 === fiber.tag && null !== fiber.memoizedState && null === fiber.memoizedState.dehydrated ? (fiber.lanes |= renderLanes, nextFiber = fiber.alternate, null !== nextFiber && (nextFiber.lanes |= renderLanes), scheduleContextWorkOnParentPath(fiber.return, renderLanes, workInProgress), nextFiber = fiber.child, nextFiber = null !== nextFiber ? nextFiber.sibling : null) : nextFiber = fiber.child;
			if (null !== nextFiber) nextFiber.return = fiber;
			else for (nextFiber = fiber; null !== nextFiber;) {
				if (nextFiber === workInProgress) {
					nextFiber = null;
					break;
				}
				fiber = nextFiber.sibling;
				if (null !== fiber) {
					fiber.return = nextFiber.return;
					nextFiber = fiber;
					break;
				}
				nextFiber = nextFiber.return;
			}
			fiber = nextFiber;
		}
	}
	function propagateParentContextChanges(current, workInProgress, renderLanes, forcePropagateEntireTree) {
		current = null;
		for (var parent = workInProgress, isInsidePropagationBailout = !1; null !== parent;) {
			if (!isInsidePropagationBailout) {
				if (0 !== (parent.flags & 524288)) isInsidePropagationBailout = !0;
				else if (0 !== (parent.flags & 262144)) break;
			}
			if (10 === parent.tag) {
				var currentParent = parent.alternate;
				if (null === currentParent) throw Error(formatProdErrorMessage(387));
				currentParent = currentParent.memoizedProps;
				if (null !== currentParent) {
					var context = parent.type;
					objectIs(parent.pendingProps.value, currentParent.value) || (null !== current ? current.push(context) : current = [context]);
				}
			} else if (parent === hostTransitionProviderCursor.current) {
				currentParent = parent.alternate;
				if (null === currentParent) throw Error(formatProdErrorMessage(387));
				currentParent.memoizedState.memoizedState !== parent.memoizedState.memoizedState && (null !== current ? current.push(HostTransitionContext) : current = [HostTransitionContext]);
			}
			parent = parent.return;
		}
		null !== current && propagateContextChanges(workInProgress, current, renderLanes, forcePropagateEntireTree);
		workInProgress.flags |= 262144;
		return null !== current;
	}
	function checkIfContextChanged(currentDependencies) {
		for (currentDependencies = currentDependencies.firstContext; null !== currentDependencies;) {
			if (!objectIs(currentDependencies.context._currentValue, currentDependencies.memoizedValue)) return !0;
			currentDependencies = currentDependencies.next;
		}
		return !1;
	}
	function prepareToReadContext(workInProgress) {
		currentlyRenderingFiber$1 = workInProgress;
		lastContextDependency = null;
		workInProgress = workInProgress.dependencies;
		null !== workInProgress && (workInProgress.firstContext = null);
	}
	function readContext(context) {
		return readContextForConsumer(currentlyRenderingFiber$1, context);
	}
	function readContextDuringReconciliation(consumer, context) {
		null === currentlyRenderingFiber$1 && prepareToReadContext(consumer);
		return readContextForConsumer(consumer, context);
	}
	function readContextForConsumer(consumer, context) {
		var value = context._currentValue;
		context = {
			context,
			memoizedValue: value,
			next: null
		};
		if (null === lastContextDependency) {
			if (null === consumer) throw Error(formatProdErrorMessage(308));
			lastContextDependency = context;
			consumer.dependencies = {
				lanes: 0,
				firstContext: context
			};
			consumer.flags |= 524288;
		} else lastContextDependency = lastContextDependency.next = context;
		return value;
	}
	var AbortControllerLocal = "undefined" !== typeof AbortController ? AbortController : function() {
		var listeners = [], signal = this.signal = {
			aborted: !1,
			addEventListener: function(type, listener) {
				listeners.push(listener);
			}
		};
		this.abort = function() {
			signal.aborted = !0;
			listeners.forEach(function(listener) {
				return listener();
			});
		};
	};
	var scheduleCallback$2 = Scheduler.unstable_scheduleCallback;
	var NormalPriority = Scheduler.unstable_NormalPriority;
	var CacheContext = {
		$$typeof: REACT_CONTEXT_TYPE,
		Consumer: null,
		Provider: null,
		_currentValue: null,
		_currentValue2: null,
		_threadCount: 0
	};
	function createCache() {
		return {
			controller: new AbortControllerLocal(),
			data: /* @__PURE__ */ new Map(),
			refCount: 0
		};
	}
	function releaseCache(cache) {
		cache.refCount--;
		0 === cache.refCount && scheduleCallback$2(NormalPriority, function() {
			cache.controller.abort();
		});
	}
	function queueTransitionTypes(root, transitionTypes) {
		if (0 !== (root.pendingLanes & 4194048)) {
			var queued = root.transitionTypes;
			null === queued && (queued = root.transitionTypes = []);
			for (root = 0; root < transitionTypes.length; root++) {
				var transitionType = transitionTypes[root];
				-1 === queued.indexOf(transitionType) && queued.push(transitionType);
			}
		}
	}
	var entangledTransitionTypes = null;
	function claimQueuedTransitionTypes(root) {
		var claimed = root.transitionTypes;
		root.transitionTypes = null;
		return claimed;
	}
	var currentEntangledListeners = null;
	var currentEntangledPendingCount = 0;
	var currentEntangledLane = 0;
	var currentEntangledActionThenable = null;
	function entangleAsyncAction(transition, thenable) {
		if (null === currentEntangledListeners) {
			var entangledListeners = currentEntangledListeners = [];
			currentEntangledPendingCount = 0;
			currentEntangledLane = requestTransitionLane();
			currentEntangledActionThenable = {
				status: "pending",
				value: void 0,
				then: function(resolve) {
					entangledListeners.push(resolve);
				}
			};
		}
		currentEntangledPendingCount++;
		thenable.then(pingEngtangledActionScope, pingEngtangledActionScope);
		return thenable;
	}
	function pingEngtangledActionScope() {
		if (0 === --currentEntangledPendingCount && (entangledTransitionTypes = null, null !== currentEntangledListeners)) {
			null !== currentEntangledActionThenable && (currentEntangledActionThenable.status = "fulfilled");
			var listeners = currentEntangledListeners;
			currentEntangledListeners = null;
			currentEntangledLane = 0;
			currentEntangledActionThenable = null;
			for (var i = 0; i < listeners.length; i++) (0, listeners[i])();
		}
	}
	function chainThenableValue(thenable, result) {
		var listeners = [], thenableWithOverride = {
			status: "pending",
			value: null,
			reason: null,
			then: function(resolve) {
				listeners.push(resolve);
			}
		};
		thenable.then(function() {
			thenableWithOverride.status = "fulfilled";
			thenableWithOverride.value = result;
			for (var i = 0; i < listeners.length; i++) (0, listeners[i])(result);
		}, function(error) {
			thenableWithOverride.status = "rejected";
			thenableWithOverride.reason = error;
			for (error = 0; error < listeners.length; error++) (0, listeners[error])(void 0);
		});
		return thenableWithOverride;
	}
	var prevOnStartTransitionFinish = ReactSharedInternals.S;
	ReactSharedInternals.S = function(transition, returnValue) {
		globalMostRecentTransitionTime = now();
		"object" === typeof returnValue && null !== returnValue && "function" === typeof returnValue.then && entangleAsyncAction(transition, returnValue);
		if (null !== entangledTransitionTypes) for (var root$28 = firstScheduledRoot; null !== root$28;) queueTransitionTypes(root$28, entangledTransitionTypes), root$28 = root$28.next;
		root$28 = transition.types;
		if (null !== root$28) {
			for (var root$29 = firstScheduledRoot; null !== root$29;) queueTransitionTypes(root$29, root$28), root$29 = root$29.next;
			if (0 !== currentEntangledLane) {
				root$29 = entangledTransitionTypes;
				null === root$29 && (root$29 = entangledTransitionTypes = []);
				for (var i = 0; i < root$28.length; i++) {
					var transitionType = root$28[i];
					-1 === root$29.indexOf(transitionType) && root$29.push(transitionType);
				}
			}
		}
		null !== prevOnStartTransitionFinish && prevOnStartTransitionFinish(transition, returnValue);
	};
	var resumedCache = createCursor(null);
	function peekCacheFromPool() {
		var cacheResumedFromPreviousRender = resumedCache.current;
		return null !== cacheResumedFromPreviousRender ? cacheResumedFromPreviousRender : workInProgressRoot.pooledCache;
	}
	function pushTransition(offscreenWorkInProgress, prevCachePool) {
		null === prevCachePool ? push(resumedCache, resumedCache.current) : push(resumedCache, prevCachePool.pool);
	}
	function getSuspendedCache() {
		var cacheFromPool = peekCacheFromPool();
		return null === cacheFromPool ? null : {
			parent: CacheContext._currentValue,
			pool: cacheFromPool
		};
	}
	var SuspenseException = Error(formatProdErrorMessage(460));
	var SuspenseyCommitException = Error(formatProdErrorMessage(474));
	var SuspenseActionException = Error(formatProdErrorMessage(542));
	var noopSuspenseyCommitThenable = { then: function() {} };
	function isThenableResolved(thenable) {
		thenable = thenable.status;
		return "fulfilled" === thenable || "rejected" === thenable;
	}
	function trackUsedThenable(thenableState, thenable, index) {
		index = thenableState[index];
		void 0 === index ? thenableState.push(thenable) : index !== thenable && (thenable.then(noop$1, noop$1), thenable = index);
		switch (thenable.status) {
			case "fulfilled": return thenable.value;
			case "rejected":
				thenableState = thenable.reason;
				checkIfUseWrappedInAsyncCatch(thenableState);
				if (void 0 === thenableState && !("reason" in thenable)) throw Error(formatProdErrorMessage(600));
				throw thenableState;
			default:
				if ("string" === typeof thenable.status) thenable.then(noop$1, noop$1);
				else {
					thenableState = workInProgressRoot;
					if (null !== thenableState && 100 < thenableState.shellSuspendCounter) throw Error(formatProdErrorMessage(482));
					thenableState = thenable;
					thenableState.status = "pending";
					thenableState.then(function(fulfilledValue) {
						if ("pending" === thenable.status) {
							var fulfilledThenable = thenable;
							fulfilledThenable.status = "fulfilled";
							fulfilledThenable.value = fulfilledValue;
						}
					}, function(error) {
						if ("pending" === thenable.status) {
							var rejectedThenable = thenable;
							rejectedThenable.status = "rejected";
							rejectedThenable.reason = error;
						}
					});
				}
				switch (thenable.status) {
					case "fulfilled": return thenable.value;
					case "rejected": throw thenableState = thenable.reason, checkIfUseWrappedInAsyncCatch(thenableState), thenableState;
				}
				suspendedThenable = thenable;
				throw SuspenseException;
		}
	}
	function resolveLazy(lazyType) {
		try {
			return (0, lazyType._init)(lazyType._payload);
		} catch (x) {
			if (null !== x && "object" === typeof x && "function" === typeof x.then) throw suspendedThenable = x, SuspenseException;
			throw x;
		}
	}
	var suspendedThenable = null;
	function getSuspendedThenable() {
		if (null === suspendedThenable) throw Error(formatProdErrorMessage(459));
		var thenable = suspendedThenable;
		suspendedThenable = null;
		return thenable;
	}
	function checkIfUseWrappedInAsyncCatch(rejectedReason) {
		if (rejectedReason === SuspenseException || rejectedReason === SuspenseActionException) throw Error(formatProdErrorMessage(483));
	}
	var thenableState$1 = null;
	var thenableIndexCounter$1 = 0;
	function unwrapThenable(thenable) {
		var index = thenableIndexCounter$1;
		thenableIndexCounter$1 += 1;
		null === thenableState$1 && (thenableState$1 = []);
		return trackUsedThenable(thenableState$1, thenable, index);
	}
	function coerceRef(workInProgress, element) {
		element = element.props.ref;
		workInProgress.ref = void 0 !== element ? element : null;
	}
	function throwOnInvalidObjectTypeImpl(returnFiber, newChild) {
		if (newChild.$$typeof === REACT_LEGACY_ELEMENT_TYPE) throw Error(formatProdErrorMessage(525));
		returnFiber = Object.prototype.toString.call(newChild);
		throw Error(formatProdErrorMessage(31, "[object Object]" === returnFiber ? "object with keys {" + Object.keys(newChild).join(", ") + "}" : returnFiber));
	}
	function createChildReconciler(shouldTrackSideEffects) {
		function deleteChild(returnFiber, childToDelete) {
			if (shouldTrackSideEffects) {
				var deletions = returnFiber.deletions;
				null === deletions ? (returnFiber.deletions = [childToDelete], returnFiber.flags |= 16) : deletions.push(childToDelete);
			}
		}
		function deleteRemainingChildren(returnFiber, currentFirstChild) {
			if (!shouldTrackSideEffects) return null;
			for (; null !== currentFirstChild;) deleteChild(returnFiber, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
			return null;
		}
		function mapRemainingChildren(currentFirstChild) {
			for (var existingChildren = /* @__PURE__ */ new Map(); null !== currentFirstChild;) null === currentFirstChild.key ? existingChildren.set(currentFirstChild.index, currentFirstChild) : existingChildren.set(currentFirstChild.key, currentFirstChild), currentFirstChild = currentFirstChild.sibling;
			return existingChildren;
		}
		function useFiber(fiber, pendingProps) {
			fiber = createWorkInProgress(fiber, pendingProps);
			fiber.index = 0;
			fiber.sibling = null;
			return fiber;
		}
		function placeChild(newFiber, lastPlacedIndex, newIndex) {
			newFiber.index = newIndex;
			if (!shouldTrackSideEffects) return newFiber.flags |= 1048576, lastPlacedIndex;
			newIndex = newFiber.alternate;
			if (null !== newIndex) return newIndex = newIndex.index, newIndex < lastPlacedIndex ? (newFiber.flags |= 2, lastPlacedIndex) : newIndex;
			newFiber.flags |= 0x8000002;
			return lastPlacedIndex;
		}
		function placeSingleChild(newFiber) {
			shouldTrackSideEffects && null === newFiber.alternate && (newFiber.flags |= 0x8000002);
			return newFiber;
		}
		function updateTextNode(returnFiber, current, textContent, lanes) {
			if (null === current || 6 !== current.tag) return current = createFiberFromText(textContent, returnFiber.mode, lanes), current.return = returnFiber, current;
			current = useFiber(current, textContent);
			current.return = returnFiber;
			return current;
		}
		function updateElement(returnFiber, current, element, lanes) {
			var elementType = element.type;
			if (elementType === REACT_FRAGMENT_TYPE) return returnFiber = updateFragment(returnFiber, current, element.props.children, lanes, element.key), coerceRef(returnFiber, element), returnFiber;
			if (null !== current && (current.elementType === elementType || "object" === typeof elementType && null !== elementType && elementType.$$typeof === REACT_LAZY_TYPE && resolveLazy(elementType) === current.type)) return current = useFiber(current, element.props), coerceRef(current, element), current.return = returnFiber, current;
			current = createFiberFromTypeAndProps(element.type, element.key, element.props, null, returnFiber.mode, lanes);
			coerceRef(current, element);
			current.return = returnFiber;
			return current;
		}
		function updatePortal(returnFiber, current, portal, lanes) {
			if (null === current || 4 !== current.tag || current.stateNode.containerInfo !== portal.containerInfo || current.stateNode.implementation !== portal.implementation) return current = createFiberFromPortal(portal, returnFiber.mode, lanes), current.return = returnFiber, current;
			current = useFiber(current, portal.children || []);
			current.return = returnFiber;
			return current;
		}
		function updateFragment(returnFiber, current, fragment, lanes, key) {
			if (null === current || 7 !== current.tag) return current = createFiberFromFragment(fragment, returnFiber.mode, lanes, key), current.return = returnFiber, current;
			current = useFiber(current, fragment);
			current.return = returnFiber;
			return current;
		}
		function createChild(returnFiber, newChild, lanes) {
			if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild) return newChild = createFiberFromText("" + newChild, returnFiber.mode, lanes), newChild.return = returnFiber, newChild;
			if ("object" === typeof newChild && null !== newChild) {
				switch (newChild.$$typeof) {
					case REACT_ELEMENT_TYPE: return lanes = createFiberFromTypeAndProps(newChild.type, newChild.key, newChild.props, null, returnFiber.mode, lanes), coerceRef(lanes, newChild), lanes.return = returnFiber, lanes;
					case REACT_PORTAL_TYPE: return newChild = createFiberFromPortal(newChild, returnFiber.mode, lanes), newChild.return = returnFiber, newChild;
					case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), createChild(returnFiber, newChild, lanes);
				}
				if (isArrayImpl(newChild) || getIteratorFn(newChild)) return newChild = createFiberFromFragment(newChild, returnFiber.mode, lanes, null), newChild.return = returnFiber, newChild;
				if ("function" === typeof newChild.then) return createChild(returnFiber, unwrapThenable(newChild), lanes);
				if (newChild.$$typeof === REACT_CONTEXT_TYPE) return createChild(returnFiber, readContextDuringReconciliation(returnFiber, newChild), lanes);
				throwOnInvalidObjectTypeImpl(returnFiber, newChild);
			}
			return null;
		}
		function updateSlot(returnFiber, oldFiber, newChild, lanes) {
			var key = null !== oldFiber ? oldFiber.key : null;
			if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild) return null !== key ? null : updateTextNode(returnFiber, oldFiber, "" + newChild, lanes);
			if ("object" === typeof newChild && null !== newChild) {
				switch (newChild.$$typeof) {
					case REACT_ELEMENT_TYPE: return newChild.key === key ? updateElement(returnFiber, oldFiber, newChild, lanes) : null;
					case REACT_PORTAL_TYPE: return newChild.key === key ? updatePortal(returnFiber, oldFiber, newChild, lanes) : null;
					case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), updateSlot(returnFiber, oldFiber, newChild, lanes);
				}
				if (isArrayImpl(newChild) || getIteratorFn(newChild)) return null !== key ? null : updateFragment(returnFiber, oldFiber, newChild, lanes, null);
				if ("function" === typeof newChild.then) return updateSlot(returnFiber, oldFiber, unwrapThenable(newChild), lanes);
				if (newChild.$$typeof === REACT_CONTEXT_TYPE) return updateSlot(returnFiber, oldFiber, readContextDuringReconciliation(returnFiber, newChild), lanes);
				throwOnInvalidObjectTypeImpl(returnFiber, newChild);
			}
			return null;
		}
		function updateFromMap(existingChildren, returnFiber, newIdx, newChild, lanes) {
			if ("string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild) return existingChildren = existingChildren.get(newIdx) || null, updateTextNode(returnFiber, existingChildren, "" + newChild, lanes);
			if ("object" === typeof newChild && null !== newChild) {
				switch (newChild.$$typeof) {
					case REACT_ELEMENT_TYPE: return existingChildren = existingChildren.get(null === newChild.key ? newIdx : newChild.key) || null, updateElement(returnFiber, existingChildren, newChild, lanes);
					case REACT_PORTAL_TYPE: return existingChildren = existingChildren.get(null === newChild.key ? newIdx : newChild.key) || null, updatePortal(returnFiber, existingChildren, newChild, lanes);
					case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), updateFromMap(existingChildren, returnFiber, newIdx, newChild, lanes);
				}
				if (isArrayImpl(newChild) || getIteratorFn(newChild)) return existingChildren = existingChildren.get(newIdx) || null, updateFragment(returnFiber, existingChildren, newChild, lanes, null);
				if ("function" === typeof newChild.then) return updateFromMap(existingChildren, returnFiber, newIdx, unwrapThenable(newChild), lanes);
				if (newChild.$$typeof === REACT_CONTEXT_TYPE) return updateFromMap(existingChildren, returnFiber, newIdx, readContextDuringReconciliation(returnFiber, newChild), lanes);
				throwOnInvalidObjectTypeImpl(returnFiber, newChild);
			}
			return null;
		}
		function reconcileChildrenArray(returnFiber, currentFirstChild, newChildren, lanes) {
			for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null; null !== oldFiber && newIdx < newChildren.length; newIdx++) {
				oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
				var newFiber = updateSlot(returnFiber, oldFiber, newChildren[newIdx], lanes);
				if (null === newFiber) {
					null === oldFiber && (oldFiber = nextOldFiber);
					break;
				}
				shouldTrackSideEffects && oldFiber && null === newFiber.alternate && deleteChild(returnFiber, oldFiber);
				currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
				null === previousNewFiber ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
				previousNewFiber = newFiber;
				oldFiber = nextOldFiber;
			}
			if (newIdx === newChildren.length) return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
			if (null === oldFiber) {
				for (; newIdx < newChildren.length; newIdx++) oldFiber = createChild(returnFiber, newChildren[newIdx], lanes), null !== oldFiber && (currentFirstChild = placeChild(oldFiber, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = oldFiber : previousNewFiber.sibling = oldFiber, previousNewFiber = oldFiber);
				isHydrating && pushTreeFork(returnFiber, newIdx);
				return resultingFirstChild;
			}
			for (oldFiber = mapRemainingChildren(oldFiber); newIdx < newChildren.length; newIdx++) nextOldFiber = updateFromMap(oldFiber, returnFiber, newIdx, newChildren[newIdx], lanes), null !== nextOldFiber && (shouldTrackSideEffects && (newFiber = nextOldFiber.alternate, null !== newFiber && oldFiber.delete(null === newFiber.key ? newIdx : newFiber.key)), currentFirstChild = placeChild(nextOldFiber, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = nextOldFiber : previousNewFiber.sibling = nextOldFiber, previousNewFiber = nextOldFiber);
			shouldTrackSideEffects && oldFiber.forEach(function(child) {
				return deleteChild(returnFiber, child);
			});
			isHydrating && pushTreeFork(returnFiber, newIdx);
			return resultingFirstChild;
		}
		function reconcileChildrenIterator(returnFiber, currentFirstChild, newChildren, lanes) {
			if (null == newChildren) throw Error(formatProdErrorMessage(151));
			for (var resultingFirstChild = null, previousNewFiber = null, oldFiber = currentFirstChild, newIdx = currentFirstChild = 0, nextOldFiber = null, step = newChildren.next(); null !== oldFiber && !step.done; newIdx++, step = newChildren.next()) {
				oldFiber.index > newIdx ? (nextOldFiber = oldFiber, oldFiber = null) : nextOldFiber = oldFiber.sibling;
				var newFiber = updateSlot(returnFiber, oldFiber, step.value, lanes);
				if (null === newFiber) {
					null === oldFiber && (oldFiber = nextOldFiber);
					break;
				}
				shouldTrackSideEffects && oldFiber && null === newFiber.alternate && deleteChild(returnFiber, oldFiber);
				currentFirstChild = placeChild(newFiber, currentFirstChild, newIdx);
				null === previousNewFiber ? resultingFirstChild = newFiber : previousNewFiber.sibling = newFiber;
				previousNewFiber = newFiber;
				oldFiber = nextOldFiber;
			}
			if (step.done) return deleteRemainingChildren(returnFiber, oldFiber), isHydrating && pushTreeFork(returnFiber, newIdx), resultingFirstChild;
			if (null === oldFiber) {
				for (; !step.done; newIdx++, step = newChildren.next()) step = createChild(returnFiber, step.value, lanes), null !== step && (currentFirstChild = placeChild(step, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
				isHydrating && pushTreeFork(returnFiber, newIdx);
				return resultingFirstChild;
			}
			for (oldFiber = mapRemainingChildren(oldFiber); !step.done; newIdx++, step = newChildren.next()) step = updateFromMap(oldFiber, returnFiber, newIdx, step.value, lanes), null !== step && (shouldTrackSideEffects && (nextOldFiber = step.alternate, null !== nextOldFiber && oldFiber.delete(null === nextOldFiber.key ? newIdx : nextOldFiber.key)), currentFirstChild = placeChild(step, currentFirstChild, newIdx), null === previousNewFiber ? resultingFirstChild = step : previousNewFiber.sibling = step, previousNewFiber = step);
			shouldTrackSideEffects && oldFiber.forEach(function(child) {
				return deleteChild(returnFiber, child);
			});
			isHydrating && pushTreeFork(returnFiber, newIdx);
			return resultingFirstChild;
		}
		function reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes) {
			"object" === typeof newChild && null !== newChild && newChild.type === REACT_FRAGMENT_TYPE && null === newChild.key && void 0 === newChild.props.ref && (newChild = newChild.props.children);
			if ("object" === typeof newChild && null !== newChild) {
				switch (newChild.$$typeof) {
					case REACT_ELEMENT_TYPE:
						a: {
							for (var key = newChild.key; null !== currentFirstChild;) {
								if (currentFirstChild.key === key) {
									key = newChild.type;
									if (key === REACT_FRAGMENT_TYPE) {
										if (7 === currentFirstChild.tag) {
											deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
											lanes = useFiber(currentFirstChild, newChild.props.children);
											coerceRef(lanes, newChild);
											lanes.return = returnFiber;
											returnFiber = lanes;
											break a;
										}
									} else if (currentFirstChild.elementType === key || "object" === typeof key && null !== key && key.$$typeof === REACT_LAZY_TYPE && resolveLazy(key) === currentFirstChild.type) {
										deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
										lanes = useFiber(currentFirstChild, newChild.props);
										coerceRef(lanes, newChild);
										lanes.return = returnFiber;
										returnFiber = lanes;
										break a;
									}
									deleteRemainingChildren(returnFiber, currentFirstChild);
									break;
								} else deleteChild(returnFiber, currentFirstChild);
								currentFirstChild = currentFirstChild.sibling;
							}
							newChild.type === REACT_FRAGMENT_TYPE ? (lanes = createFiberFromFragment(newChild.props.children, returnFiber.mode, lanes, newChild.key), coerceRef(lanes, newChild), lanes.return = returnFiber, returnFiber = lanes) : (lanes = createFiberFromTypeAndProps(newChild.type, newChild.key, newChild.props, null, returnFiber.mode, lanes), coerceRef(lanes, newChild), lanes.return = returnFiber, returnFiber = lanes);
						}
						return placeSingleChild(returnFiber);
					case REACT_PORTAL_TYPE:
						a: {
							for (key = newChild.key; null !== currentFirstChild;) {
								if (currentFirstChild.key === key) if (4 === currentFirstChild.tag && currentFirstChild.stateNode.containerInfo === newChild.containerInfo && currentFirstChild.stateNode.implementation === newChild.implementation) {
									deleteRemainingChildren(returnFiber, currentFirstChild.sibling);
									lanes = useFiber(currentFirstChild, newChild.children || []);
									lanes.return = returnFiber;
									returnFiber = lanes;
									break a;
								} else {
									deleteRemainingChildren(returnFiber, currentFirstChild);
									break;
								}
								else deleteChild(returnFiber, currentFirstChild);
								currentFirstChild = currentFirstChild.sibling;
							}
							lanes = createFiberFromPortal(newChild, returnFiber.mode, lanes);
							lanes.return = returnFiber;
							returnFiber = lanes;
						}
						return placeSingleChild(returnFiber);
					case REACT_LAZY_TYPE: return newChild = resolveLazy(newChild), reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes);
				}
				if (isArrayImpl(newChild)) return reconcileChildrenArray(returnFiber, currentFirstChild, newChild, lanes);
				if (getIteratorFn(newChild)) {
					key = getIteratorFn(newChild);
					if ("function" !== typeof key) throw Error(formatProdErrorMessage(150));
					newChild = key.call(newChild);
					return reconcileChildrenIterator(returnFiber, currentFirstChild, newChild, lanes);
				}
				if ("function" === typeof newChild.then) return reconcileChildFibersImpl(returnFiber, currentFirstChild, unwrapThenable(newChild), lanes);
				if (newChild.$$typeof === REACT_CONTEXT_TYPE) return reconcileChildFibersImpl(returnFiber, currentFirstChild, readContextDuringReconciliation(returnFiber, newChild), lanes);
				throwOnInvalidObjectTypeImpl(returnFiber, newChild);
			}
			return "string" === typeof newChild && "" !== newChild || "number" === typeof newChild || "bigint" === typeof newChild ? (newChild = "" + newChild, null !== currentFirstChild && 6 === currentFirstChild.tag ? (deleteRemainingChildren(returnFiber, currentFirstChild.sibling), lanes = useFiber(currentFirstChild, newChild), lanes.return = returnFiber, returnFiber = lanes) : (deleteRemainingChildren(returnFiber, currentFirstChild), lanes = createFiberFromText(newChild, returnFiber.mode, lanes), lanes.return = returnFiber, returnFiber = lanes), placeSingleChild(returnFiber)) : deleteRemainingChildren(returnFiber, currentFirstChild);
		}
		return function(returnFiber, currentFirstChild, newChild, lanes) {
			try {
				thenableIndexCounter$1 = 0;
				var firstChildFiber = reconcileChildFibersImpl(returnFiber, currentFirstChild, newChild, lanes);
				thenableState$1 = null;
				return firstChildFiber;
			} catch (x) {
				if (x === SuspenseException || x === SuspenseActionException) throw x;
				var fiber = createFiberImplClass(29, x, null, returnFiber.mode);
				fiber.lanes = lanes;
				fiber.return = returnFiber;
				return fiber;
			}
		};
	}
	var reconcileChildFibers = createChildReconciler(!0);
	var mountChildFibers = createChildReconciler(!1);
	var hasForceUpdate = !1;
	function initializeUpdateQueue(fiber) {
		fiber.updateQueue = {
			baseState: fiber.memoizedState,
			firstBaseUpdate: null,
			lastBaseUpdate: null,
			shared: {
				pending: null,
				lanes: 0,
				hiddenCallbacks: null
			},
			callbacks: null
		};
	}
	function cloneUpdateQueue(current, workInProgress) {
		current = current.updateQueue;
		workInProgress.updateQueue === current && (workInProgress.updateQueue = {
			baseState: current.baseState,
			firstBaseUpdate: current.firstBaseUpdate,
			lastBaseUpdate: current.lastBaseUpdate,
			shared: current.shared,
			callbacks: null
		});
	}
	function createUpdate(lane) {
		return {
			lane,
			tag: 0,
			payload: null,
			callback: null,
			next: null
		};
	}
	function enqueueUpdate(fiber, update, lane) {
		var updateQueue = fiber.updateQueue;
		if (null === updateQueue) return null;
		updateQueue = updateQueue.shared;
		if (0 !== (executionContext & 2)) {
			var pending = updateQueue.pending;
			null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
			updateQueue.pending = update;
			update = getRootForUpdatedFiber(fiber);
			markUpdateLaneFromFiberToRoot(fiber, null, lane);
			return update;
		}
		enqueueUpdate$1(fiber, updateQueue, update, lane);
		return getRootForUpdatedFiber(fiber);
	}
	function entangleTransitions(root, fiber, lane) {
		fiber = fiber.updateQueue;
		if (null !== fiber && (fiber = fiber.shared, 0 !== (lane & 4194048))) {
			var queueLanes = fiber.lanes;
			queueLanes &= root.pendingLanes;
			lane |= queueLanes;
			fiber.lanes = lane;
			markRootEntangled(root, lane);
		}
	}
	function enqueueCapturedUpdate(workInProgress, capturedUpdate) {
		var queue = workInProgress.updateQueue, current = workInProgress.alternate;
		if (null !== current && (current = current.updateQueue, queue === current)) {
			var newFirst = null, newLast = null;
			queue = queue.firstBaseUpdate;
			if (null !== queue) {
				do {
					var clone = {
						lane: queue.lane,
						tag: queue.tag,
						payload: queue.payload,
						callback: null,
						next: null
					};
					null === newLast ? newFirst = newLast = clone : newLast = newLast.next = clone;
					queue = queue.next;
				} while (null !== queue);
				null === newLast ? newFirst = newLast = capturedUpdate : newLast = newLast.next = capturedUpdate;
			} else newFirst = newLast = capturedUpdate;
			queue = {
				baseState: current.baseState,
				firstBaseUpdate: newFirst,
				lastBaseUpdate: newLast,
				shared: current.shared,
				callbacks: current.callbacks
			};
			workInProgress.updateQueue = queue;
			return;
		}
		workInProgress = queue.lastBaseUpdate;
		null === workInProgress ? queue.firstBaseUpdate = capturedUpdate : workInProgress.next = capturedUpdate;
		queue.lastBaseUpdate = capturedUpdate;
	}
	var didReadFromEntangledAsyncAction = !1;
	function suspendIfUpdateReadFromEntangledAsyncAction() {
		if (didReadFromEntangledAsyncAction) {
			var entangledActionThenable = currentEntangledActionThenable;
			if (null !== entangledActionThenable) throw entangledActionThenable;
		}
	}
	function processUpdateQueue(workInProgress$jscomp$0, props, instance$jscomp$0, renderLanes) {
		didReadFromEntangledAsyncAction = !1;
		var queue = workInProgress$jscomp$0.updateQueue;
		hasForceUpdate = !1;
		var firstBaseUpdate = queue.firstBaseUpdate, lastBaseUpdate = queue.lastBaseUpdate, pendingQueue = queue.shared.pending;
		if (null !== pendingQueue) {
			queue.shared.pending = null;
			var lastPendingUpdate = pendingQueue, firstPendingUpdate = lastPendingUpdate.next;
			lastPendingUpdate.next = null;
			null === lastBaseUpdate ? firstBaseUpdate = firstPendingUpdate : lastBaseUpdate.next = firstPendingUpdate;
			lastBaseUpdate = lastPendingUpdate;
			var current = workInProgress$jscomp$0.alternate;
			null !== current && (current = current.updateQueue, pendingQueue = current.lastBaseUpdate, pendingQueue !== lastBaseUpdate && (null === pendingQueue ? current.firstBaseUpdate = firstPendingUpdate : pendingQueue.next = firstPendingUpdate, current.lastBaseUpdate = lastPendingUpdate));
		}
		if (null !== firstBaseUpdate) {
			var newState = queue.baseState;
			lastBaseUpdate = 0;
			current = firstPendingUpdate = lastPendingUpdate = null;
			pendingQueue = firstBaseUpdate;
			do {
				var updateLane = pendingQueue.lane & -536870913, isHiddenUpdate = updateLane !== pendingQueue.lane;
				if (isHiddenUpdate ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes & updateLane) === updateLane) {
					0 !== updateLane && updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction = !0);
					null !== current && (current = current.next = {
						lane: 0,
						tag: pendingQueue.tag,
						payload: pendingQueue.payload,
						callback: null,
						next: null
					});
					a: {
						var workInProgress = workInProgress$jscomp$0, update = pendingQueue;
						updateLane = props;
						var instance = instance$jscomp$0;
						switch (update.tag) {
							case 1:
								workInProgress = update.payload;
								if ("function" === typeof workInProgress) {
									newState = workInProgress.call(instance, newState, updateLane);
									break a;
								}
								newState = workInProgress;
								break a;
							case 3: workInProgress.flags = workInProgress.flags & -65537 | 128;
							case 0:
								workInProgress = update.payload;
								updateLane = "function" === typeof workInProgress ? workInProgress.call(instance, newState, updateLane) : workInProgress;
								if (null === updateLane || void 0 === updateLane) break a;
								newState = assign({}, newState, updateLane);
								break a;
							case 2: hasForceUpdate = !0;
						}
					}
					updateLane = pendingQueue.callback;
					null !== updateLane && (workInProgress$jscomp$0.flags |= 64, isHiddenUpdate && (workInProgress$jscomp$0.flags |= 8192), isHiddenUpdate = queue.callbacks, null === isHiddenUpdate ? queue.callbacks = [updateLane] : isHiddenUpdate.push(updateLane));
				} else isHiddenUpdate = {
					lane: updateLane,
					tag: pendingQueue.tag,
					payload: pendingQueue.payload,
					callback: pendingQueue.callback,
					next: null
				}, null === current ? (firstPendingUpdate = current = isHiddenUpdate, lastPendingUpdate = newState) : current = current.next = isHiddenUpdate, lastBaseUpdate |= updateLane;
				pendingQueue = pendingQueue.next;
				if (null === pendingQueue) if (pendingQueue = queue.shared.pending, null === pendingQueue) break;
				else isHiddenUpdate = pendingQueue, pendingQueue = isHiddenUpdate.next, isHiddenUpdate.next = null, queue.lastBaseUpdate = isHiddenUpdate, queue.shared.pending = null;
			} while (1);
			null === current && (lastPendingUpdate = newState);
			queue.baseState = lastPendingUpdate;
			queue.firstBaseUpdate = firstPendingUpdate;
			queue.lastBaseUpdate = current;
			null === firstBaseUpdate && (queue.shared.lanes = 0);
			workInProgressRootSkippedLanes |= lastBaseUpdate;
			workInProgress$jscomp$0.lanes = lastBaseUpdate;
			workInProgress$jscomp$0.memoizedState = newState;
		}
	}
	function callCallback(callback, context) {
		if ("function" !== typeof callback) throw Error(formatProdErrorMessage(191, callback));
		callback.call(context);
	}
	function commitCallbacks(updateQueue, context) {
		var callbacks = updateQueue.callbacks;
		if (null !== callbacks) for (updateQueue.callbacks = null, updateQueue = 0; updateQueue < callbacks.length; updateQueue++) callCallback(callbacks[updateQueue], context);
	}
	var currentTreeHiddenStackCursor = createCursor(null);
	var prevEntangledRenderLanesCursor = createCursor(0);
	function pushHiddenContext(fiber, context) {
		fiber = entangledRenderLanes;
		push(prevEntangledRenderLanesCursor, fiber);
		push(currentTreeHiddenStackCursor, context);
		entangledRenderLanes = fiber | context.baseLanes;
	}
	function reuseHiddenContextOnStack() {
		push(prevEntangledRenderLanesCursor, entangledRenderLanes);
		push(currentTreeHiddenStackCursor, currentTreeHiddenStackCursor.current);
	}
	function popHiddenContext() {
		entangledRenderLanes = prevEntangledRenderLanesCursor.current;
		pop(currentTreeHiddenStackCursor);
		pop(prevEntangledRenderLanesCursor);
	}
	var suspenseHandlerStackCursor = createCursor(null);
	var shellBoundary = null;
	function pushPrimaryTreeSuspenseHandler(handler) {
		var current = handler.alternate;
		push(suspenseStackCursor, suspenseStackCursor.current & 1);
		push(suspenseHandlerStackCursor, handler);
		null === shellBoundary && (null === current || null !== currentTreeHiddenStackCursor.current ? shellBoundary = handler : null !== current.memoizedState && (shellBoundary = handler));
	}
	function pushDehydratedActivitySuspenseHandler(fiber) {
		push(suspenseStackCursor, suspenseStackCursor.current);
		push(suspenseHandlerStackCursor, fiber);
		null === shellBoundary && (shellBoundary = fiber);
	}
	function pushOffscreenSuspenseHandler(fiber) {
		22 === fiber.tag ? (push(suspenseStackCursor, suspenseStackCursor.current), push(suspenseHandlerStackCursor, fiber), null === shellBoundary && (shellBoundary = fiber)) : reuseSuspenseHandlerOnStack();
	}
	function reuseSuspenseHandlerOnStack() {
		push(suspenseStackCursor, suspenseStackCursor.current);
		push(suspenseHandlerStackCursor, suspenseHandlerStackCursor.current);
	}
	function popSuspenseHandler(fiber) {
		pop(suspenseHandlerStackCursor);
		shellBoundary === fiber && (shellBoundary = null);
		pop(suspenseStackCursor);
	}
	var suspenseStackCursor = createCursor(0);
	function pushSuspenseListContext(fiber, newContext) {
		push(suspenseHandlerStackCursor, suspenseHandlerStackCursor.current);
		push(suspenseStackCursor, newContext);
	}
	function popSuspenseListContext(fiber) {
		pop(suspenseStackCursor);
		pop(suspenseHandlerStackCursor);
		shellBoundary === fiber && (shellBoundary = null);
	}
	function findFirstSuspended(row) {
		for (var node = row; null !== node;) {
			if (13 === node.tag) {
				var state = node.memoizedState;
				if (null !== state && (state = state.dehydrated, null === state || isSuspenseInstancePending(state) || isSuspenseInstanceFallback(state))) return node;
			} else if (19 === node.tag && "independent" !== node.memoizedProps.revealOrder) {
				if (0 !== (node.flags & 128)) return node;
			} else if (null !== node.child) {
				node.child.return = node;
				node = node.child;
				continue;
			}
			if (node === row) break;
			for (; null === node.sibling;) {
				if (null === node.return || node.return === row) return null;
				node = node.return;
			}
			node.sibling.return = node.return;
			node = node.sibling;
		}
		return null;
	}
	var renderLanes = 0;
	var currentlyRenderingFiber = null;
	var currentHook = null;
	var workInProgressHook = null;
	var didScheduleRenderPhaseUpdate = !1;
	var didScheduleRenderPhaseUpdateDuringThisPass = !1;
	var shouldDoubleInvokeUserFnsInHooksDEV = !1;
	var localIdCounter = 0;
	var thenableIndexCounter = 0;
	var thenableState = null;
	var globalClientIdCounter = 0;
	function throwInvalidHookError() {
		throw Error(formatProdErrorMessage(321));
	}
	function areHookInputsEqual(nextDeps, prevDeps) {
		if (null === prevDeps) return !1;
		for (var i = 0; i < prevDeps.length && i < nextDeps.length; i++) if (!objectIs(nextDeps[i], prevDeps[i])) return !1;
		return !0;
	}
	function renderWithHooks(current, workInProgress, Component, props, secondArg, nextRenderLanes) {
		renderLanes = nextRenderLanes;
		currentlyRenderingFiber = workInProgress;
		workInProgress.memoizedState = null;
		workInProgress.updateQueue = null;
		workInProgress.lanes = 0;
		ReactSharedInternals.H = null === current || null === current.memoizedState ? HooksDispatcherOnMount : HooksDispatcherOnUpdate;
		shouldDoubleInvokeUserFnsInHooksDEV = !1;
		nextRenderLanes = Component(props, secondArg);
		shouldDoubleInvokeUserFnsInHooksDEV = !1;
		didScheduleRenderPhaseUpdateDuringThisPass && (nextRenderLanes = renderWithHooksAgain(workInProgress, Component, props, secondArg));
		finishRenderingHooks(current);
		return nextRenderLanes;
	}
	function finishRenderingHooks(current) {
		ReactSharedInternals.H = ContextOnlyDispatcher;
		var didRenderTooFewHooks = null !== currentHook && null !== currentHook.next;
		renderLanes = 0;
		workInProgressHook = currentHook = currentlyRenderingFiber = null;
		didScheduleRenderPhaseUpdate = !1;
		thenableIndexCounter = 0;
		thenableState = null;
		if (didRenderTooFewHooks) throw Error(formatProdErrorMessage(300));
		null === current || didReceiveUpdate || (current = current.dependencies, null !== current && checkIfContextChanged(current) && (didReceiveUpdate = !0));
	}
	function renderWithHooksAgain(workInProgress, Component, props, secondArg) {
		currentlyRenderingFiber = workInProgress;
		var numberOfReRenders = 0;
		do {
			didScheduleRenderPhaseUpdateDuringThisPass && (thenableState = null);
			thenableIndexCounter = 0;
			didScheduleRenderPhaseUpdateDuringThisPass = !1;
			if (25 <= numberOfReRenders) throw Error(formatProdErrorMessage(301));
			numberOfReRenders += 1;
			workInProgressHook = currentHook = null;
			if (null != workInProgress.updateQueue) {
				var children = workInProgress.updateQueue;
				children.lastEffect = null;
				children.events = null;
				children.stores = null;
				null != children.memoCache && (children.memoCache.index = 0);
			}
			ReactSharedInternals.H = HooksDispatcherOnRerender;
			children = Component(props, secondArg);
		} while (didScheduleRenderPhaseUpdateDuringThisPass);
		return children;
	}
	function TransitionAwareHostComponent() {
		var dispatcher = ReactSharedInternals.H, maybeThenable = dispatcher.useState()[0];
		maybeThenable = "function" === typeof maybeThenable.then ? useThenable(maybeThenable) : maybeThenable;
		dispatcher = dispatcher.useState()[0];
		(null !== currentHook ? currentHook.memoizedState : null) !== dispatcher && (currentlyRenderingFiber.flags |= 1024);
		return maybeThenable;
	}
	function checkDidRenderIdHook() {
		var didRenderIdHook = 0 !== localIdCounter;
		localIdCounter = 0;
		return didRenderIdHook;
	}
	function bailoutHooks(current, workInProgress, lanes) {
		workInProgress.updateQueue = current.updateQueue;
		workInProgress.flags &= -2053;
		current.lanes &= ~lanes;
	}
	function resetHooksOnUnwind(workInProgress) {
		if (didScheduleRenderPhaseUpdate) {
			for (workInProgress = workInProgress.memoizedState; null !== workInProgress;) {
				var queue = workInProgress.queue;
				null !== queue && (queue.pending = null);
				workInProgress = workInProgress.next;
			}
			didScheduleRenderPhaseUpdate = !1;
		}
		renderLanes = 0;
		workInProgressHook = currentHook = currentlyRenderingFiber = null;
		didScheduleRenderPhaseUpdateDuringThisPass = !1;
		thenableIndexCounter = localIdCounter = 0;
		thenableState = null;
	}
	function mountWorkInProgressHook() {
		var hook = {
			memoizedState: null,
			baseState: null,
			baseQueue: null,
			queue: null,
			next: null
		};
		null === workInProgressHook ? currentlyRenderingFiber.memoizedState = workInProgressHook = hook : workInProgressHook = workInProgressHook.next = hook;
		return workInProgressHook;
	}
	function updateWorkInProgressHook() {
		if (null === currentHook) {
			var nextCurrentHook = currentlyRenderingFiber.alternate;
			nextCurrentHook = null !== nextCurrentHook ? nextCurrentHook.memoizedState : null;
		} else nextCurrentHook = currentHook.next;
		var nextWorkInProgressHook = null === workInProgressHook ? currentlyRenderingFiber.memoizedState : workInProgressHook.next;
		if (null !== nextWorkInProgressHook) workInProgressHook = nextWorkInProgressHook, currentHook = nextCurrentHook;
		else {
			if (null === nextCurrentHook) {
				if (null === currentlyRenderingFiber.alternate) throw Error(formatProdErrorMessage(467));
				throw Error(formatProdErrorMessage(310));
			}
			currentHook = nextCurrentHook;
			nextCurrentHook = {
				memoizedState: currentHook.memoizedState,
				baseState: currentHook.baseState,
				baseQueue: currentHook.baseQueue,
				queue: currentHook.queue,
				next: null
			};
			null === workInProgressHook ? currentlyRenderingFiber.memoizedState = workInProgressHook = nextCurrentHook : workInProgressHook = workInProgressHook.next = nextCurrentHook;
		}
		return workInProgressHook;
	}
	function createFunctionComponentUpdateQueue() {
		return {
			lastEffect: null,
			events: null,
			stores: null,
			memoCache: null
		};
	}
	function useThenable(thenable) {
		var index = thenableIndexCounter;
		thenableIndexCounter += 1;
		null === thenableState && (thenableState = []);
		thenable = trackUsedThenable(thenableState, thenable, index);
		index = currentlyRenderingFiber;
		null === (null === workInProgressHook ? index.memoizedState : workInProgressHook.next) && (index = index.alternate, ReactSharedInternals.H = null === index || null === index.memoizedState ? HooksDispatcherOnMount : HooksDispatcherOnUpdate);
		return thenable;
	}
	function use(usable) {
		if (null !== usable && "object" === typeof usable) {
			if ("function" === typeof usable.then) return useThenable(usable);
			if (usable.$$typeof === REACT_RECOVERABLE_TYPE) return;
			if (usable.$$typeof === REACT_CONTEXT_TYPE) return readContext(usable);
		}
		throw Error(formatProdErrorMessage(438, String(usable)));
	}
	function useMemoCache(size) {
		var memoCache = null, updateQueue = currentlyRenderingFiber.updateQueue;
		null !== updateQueue && (memoCache = updateQueue.memoCache);
		if (null == memoCache) {
			var current = currentlyRenderingFiber.alternate;
			null !== current && (current = current.updateQueue, null !== current && (current = current.memoCache, null != current && (memoCache = {
				data: current.data.map(function(array) {
					return array.slice();
				}),
				index: 0
			})));
		}
		memoCache ??= {
			data: [],
			index: 0
		};
		null === updateQueue && (updateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = updateQueue);
		updateQueue.memoCache = memoCache;
		updateQueue = memoCache.data[memoCache.index];
		if (void 0 === updateQueue) for (updateQueue = memoCache.data[memoCache.index] = Array(size), current = 0; current < size; current++) updateQueue[current] = REACT_MEMO_CACHE_SENTINEL;
		memoCache.index++;
		return updateQueue;
	}
	function basicStateReducer(state, action) {
		return "function" === typeof action ? action(state) : action;
	}
	function updateReducer(reducer) {
		return updateReducerImpl(updateWorkInProgressHook(), currentHook, reducer);
	}
	function updateReducerImpl(hook, current, reducer) {
		var queue = hook.queue;
		if (null === queue) throw Error(formatProdErrorMessage(311));
		queue.lastRenderedReducer = reducer;
		var baseQueue = hook.baseQueue, pendingQueue = queue.pending;
		if (null !== pendingQueue) {
			if (null !== baseQueue) {
				var baseFirst = baseQueue.next;
				baseQueue.next = pendingQueue.next;
				pendingQueue.next = baseFirst;
			}
			current.baseQueue = baseQueue = pendingQueue;
			queue.pending = null;
		}
		pendingQueue = hook.baseState;
		if (null === baseQueue) hook.memoizedState = pendingQueue;
		else {
			current = baseQueue.next;
			var newBaseQueueFirst = baseFirst = null, newBaseQueueLast = null, update = current, didReadFromEntangledAsyncAction$64 = !1;
			do {
				var updateLane = update.lane & -536870913;
				if (updateLane !== update.lane ? (workInProgressRootRenderLanes & updateLane) === updateLane : (renderLanes & updateLane) === updateLane) {
					var revertLane = update.revertLane;
					if (0 === revertLane) null !== newBaseQueueLast && (newBaseQueueLast = newBaseQueueLast.next = {
						lane: 0,
						revertLane: 0,
						gesture: null,
						action: update.action,
						hasEagerState: update.hasEagerState,
						eagerState: update.eagerState,
						next: null
					}), updateLane === currentEntangledLane && (didReadFromEntangledAsyncAction$64 = !0);
					else if ((renderLanes & revertLane) === revertLane) {
						update = update.next;
						revertLane === currentEntangledLane && (didReadFromEntangledAsyncAction$64 = !0);
						continue;
					} else updateLane = {
						lane: 0,
						revertLane: update.revertLane,
						gesture: null,
						action: update.action,
						hasEagerState: update.hasEagerState,
						eagerState: update.eagerState,
						next: null
					}, null === newBaseQueueLast ? (newBaseQueueFirst = newBaseQueueLast = updateLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = updateLane, currentlyRenderingFiber.lanes |= revertLane, workInProgressRootSkippedLanes |= revertLane;
					updateLane = update.action;
					shouldDoubleInvokeUserFnsInHooksDEV && reducer(pendingQueue, updateLane);
					pendingQueue = update.hasEagerState ? update.eagerState : reducer(pendingQueue, updateLane);
				} else revertLane = {
					lane: updateLane,
					revertLane: update.revertLane,
					gesture: update.gesture,
					action: update.action,
					hasEagerState: update.hasEagerState,
					eagerState: update.eagerState,
					next: null
				}, null === newBaseQueueLast ? (newBaseQueueFirst = newBaseQueueLast = revertLane, baseFirst = pendingQueue) : newBaseQueueLast = newBaseQueueLast.next = revertLane, currentlyRenderingFiber.lanes |= updateLane, workInProgressRootSkippedLanes |= updateLane;
				update = update.next;
			} while (null !== update && update !== current);
			null === newBaseQueueLast ? baseFirst = pendingQueue : newBaseQueueLast.next = newBaseQueueFirst;
			if (!objectIs(pendingQueue, hook.memoizedState) && (didReceiveUpdate = !0, didReadFromEntangledAsyncAction$64 && (reducer = currentEntangledActionThenable, null !== reducer))) throw reducer;
			hook.memoizedState = pendingQueue;
			hook.baseState = baseFirst;
			hook.baseQueue = newBaseQueueLast;
			queue.lastRenderedState = pendingQueue;
		}
		null === baseQueue && (queue.lanes = 0);
		return [hook.memoizedState, queue.dispatch];
	}
	function rerenderReducer(reducer) {
		var hook = updateWorkInProgressHook(), queue = hook.queue;
		if (null === queue) throw Error(formatProdErrorMessage(311));
		queue.lastRenderedReducer = reducer;
		var dispatch = queue.dispatch, lastRenderPhaseUpdate = queue.pending, newState = hook.memoizedState;
		if (null !== lastRenderPhaseUpdate) {
			queue.pending = null;
			var update = lastRenderPhaseUpdate = lastRenderPhaseUpdate.next;
			do
				newState = reducer(newState, update.action), update = update.next;
			while (update !== lastRenderPhaseUpdate);
			objectIs(newState, hook.memoizedState) || (didReceiveUpdate = !0);
			hook.memoizedState = newState;
			null === hook.baseQueue && (hook.baseState = newState);
			queue.lastRenderedState = newState;
		}
		return [newState, dispatch];
	}
	function updateSyncExternalStore(subscribe, getSnapshot, getServerSnapshot) {
		var fiber = currentlyRenderingFiber, hook = updateWorkInProgressHook(), isHydrating$jscomp$0 = isHydrating;
		if (isHydrating$jscomp$0) {
			if (void 0 === getServerSnapshot) throw Error(formatProdErrorMessage(407));
			getServerSnapshot = getServerSnapshot();
		} else getServerSnapshot = getSnapshot();
		var snapshotChanged = !objectIs((currentHook || hook).memoizedState, getServerSnapshot);
		snapshotChanged && (hook.memoizedState = getServerSnapshot, didReceiveUpdate = !0);
		hook = hook.queue;
		updateEffect(subscribeToStore.bind(null, fiber, hook, subscribe), [subscribe]);
		subscribe = hook.getSnapshot !== getSnapshot || snapshotChanged || null !== workInProgressHook && 0 !== (workInProgressHook.memoizedState.tag & 1);
		pushSimpleEffect(subscribe ? 9 : 8, { destroy: void 0 }, updateStoreInstance.bind(null, fiber, hook, getServerSnapshot, getSnapshot), null);
		if (subscribe) {
			fiber.flags |= 2048;
			if (null === workInProgressRoot) throw Error(formatProdErrorMessage(349));
			isHydrating$jscomp$0 || 0 !== (renderLanes & 127) || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
		}
		return getServerSnapshot;
	}
	function pushStoreConsistencyCheck(fiber, getSnapshot, renderedSnapshot) {
		fiber.flags |= 16384;
		fiber = {
			getSnapshot,
			value: renderedSnapshot
		};
		getSnapshot = currentlyRenderingFiber.updateQueue;
		null === getSnapshot ? (getSnapshot = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = getSnapshot, getSnapshot.stores = [fiber]) : (renderedSnapshot = getSnapshot.stores, null === renderedSnapshot ? getSnapshot.stores = [fiber] : renderedSnapshot.push(fiber));
	}
	function updateStoreInstance(fiber, inst, nextSnapshot, getSnapshot) {
		inst.value = nextSnapshot;
		inst.getSnapshot = getSnapshot;
		checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
	}
	function subscribeToStore(fiber, inst, subscribe) {
		return subscribe(function() {
			checkIfSnapshotChanged(inst) && forceStoreRerender(fiber);
		});
	}
	function checkIfSnapshotChanged(inst) {
		var latestGetSnapshot = inst.getSnapshot;
		inst = inst.value;
		try {
			var nextValue = latestGetSnapshot();
			return !objectIs(inst, nextValue);
		} catch (error) {
			return !0;
		}
	}
	function forceStoreRerender(fiber) {
		var root = enqueueConcurrentRenderForLane(fiber, 2);
		null !== root && scheduleUpdateOnFiber(root, fiber, 2);
	}
	function mountStateImpl(initialState) {
		var hook = mountWorkInProgressHook();
		if ("function" === typeof initialState) {
			var initialStateInitializer = initialState;
			initialState = initialStateInitializer();
			if (shouldDoubleInvokeUserFnsInHooksDEV) {
				setIsStrictModeForDevtools(!0);
				try {
					initialStateInitializer();
				} finally {
					setIsStrictModeForDevtools(!1);
				}
			}
		}
		hook.memoizedState = hook.baseState = initialState;
		hook.queue = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: basicStateReducer,
			lastRenderedState: initialState
		};
		return hook;
	}
	function updateOptimisticImpl(hook, current, passthrough, reducer) {
		hook.baseState = passthrough;
		return updateReducerImpl(hook, currentHook, "function" === typeof reducer ? reducer : basicStateReducer);
	}
	function dispatchActionState(fiber, actionQueue, setPendingState, setState, payload) {
		if (isRenderPhaseUpdate(fiber)) throw Error(formatProdErrorMessage(485));
		fiber = actionQueue.action;
		if (null !== fiber) {
			var actionNode = {
				payload,
				action: fiber,
				next: null,
				isTransition: !0,
				status: "pending",
				value: null,
				reason: null,
				listeners: [],
				then: function(listener) {
					actionNode.listeners.push(listener);
				}
			};
			null !== ReactSharedInternals.T ? setPendingState(!0) : actionNode.isTransition = !1;
			setState(actionNode);
			setPendingState = actionQueue.pending;
			null === setPendingState ? (actionNode.next = actionQueue.pending = actionNode, runActionStateAction(actionQueue, actionNode)) : (actionNode.next = setPendingState.next, actionQueue.pending = setPendingState.next = actionNode);
		}
	}
	function runActionStateAction(actionQueue, node) {
		var action = node.action, payload = node.payload, prevState = actionQueue.state;
		if (node.isTransition) {
			var prevTransition = ReactSharedInternals.T, currentTransition = {};
			currentTransition.types = null !== prevTransition ? prevTransition.types : null;
			ReactSharedInternals.T = currentTransition;
			try {
				var returnValue = action(prevState, payload), onStartTransitionFinish = ReactSharedInternals.S;
				null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
				handleActionReturnValue(actionQueue, node, returnValue);
			} catch (error) {
				onActionError(actionQueue, node, error);
			} finally {
				null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
			}
		} else try {
			prevTransition = action(prevState, payload), handleActionReturnValue(actionQueue, node, prevTransition);
		} catch (error$70) {
			onActionError(actionQueue, node, error$70);
		}
	}
	function handleActionReturnValue(actionQueue, node, returnValue) {
		null !== returnValue && "object" === typeof returnValue && "function" === typeof returnValue.then ? returnValue.then(function(nextState) {
			onActionSuccess(actionQueue, node, nextState);
		}, function(error) {
			return onActionError(actionQueue, node, error);
		}) : onActionSuccess(actionQueue, node, returnValue);
	}
	function onActionSuccess(actionQueue, actionNode, nextState) {
		actionNode.status = "fulfilled";
		actionNode.value = nextState;
		notifyActionListeners(actionNode);
		actionQueue.state = nextState;
		actionNode = actionQueue.pending;
		null !== actionNode && (nextState = actionNode.next, nextState === actionNode ? actionQueue.pending = null : (nextState = nextState.next, actionNode.next = nextState, runActionStateAction(actionQueue, nextState)));
	}
	function onActionError(actionQueue, actionNode, error) {
		var last = actionQueue.pending;
		actionQueue.pending = null;
		if (null !== last) {
			last = last.next;
			do
				actionNode.status = "rejected", actionNode.reason = error, notifyActionListeners(actionNode), actionNode = actionNode.next;
			while (actionNode !== last);
		}
		actionQueue.action = null;
	}
	function notifyActionListeners(actionNode) {
		actionNode = actionNode.listeners;
		for (var i = 0; i < actionNode.length; i++) (0, actionNode[i])();
	}
	function actionStateReducer(oldState, newState) {
		return newState;
	}
	function mountActionState(action, initialStateProp) {
		if (isHydrating) {
			var ssrFormState = workInProgressRoot.formState;
			if (null !== ssrFormState) {
				a: {
					var JSCompiler_inline_result = currentlyRenderingFiber;
					if (isHydrating) {
						if (nextHydratableInstance) {
							b: {
								var JSCompiler_inline_result$jscomp$0 = nextHydratableInstance;
								for (var inRootOrSingleton = rootOrSingletonContext; 8 !== JSCompiler_inline_result$jscomp$0.nodeType;) {
									if (!inRootOrSingleton) {
										JSCompiler_inline_result$jscomp$0 = null;
										break b;
									}
									JSCompiler_inline_result$jscomp$0 = getNextHydratable(JSCompiler_inline_result$jscomp$0.nextSibling);
									if (null === JSCompiler_inline_result$jscomp$0) {
										JSCompiler_inline_result$jscomp$0 = null;
										break b;
									}
								}
								inRootOrSingleton = JSCompiler_inline_result$jscomp$0.data;
								JSCompiler_inline_result$jscomp$0 = "F!" === inRootOrSingleton || "F" === inRootOrSingleton ? JSCompiler_inline_result$jscomp$0 : null;
							}
							if (JSCompiler_inline_result$jscomp$0) {
								nextHydratableInstance = getNextHydratable(JSCompiler_inline_result$jscomp$0.nextSibling);
								JSCompiler_inline_result = "F!" === JSCompiler_inline_result$jscomp$0.data;
								break a;
							}
						}
						throwOnHydrationMismatch(JSCompiler_inline_result);
					}
					JSCompiler_inline_result = !1;
				}
				JSCompiler_inline_result && (initialStateProp = ssrFormState[0]);
			}
		}
		ssrFormState = mountWorkInProgressHook();
		ssrFormState.memoizedState = ssrFormState.baseState = initialStateProp;
		JSCompiler_inline_result = {
			pending: null,
			lanes: 0,
			dispatch: null,
			lastRenderedReducer: actionStateReducer,
			lastRenderedState: initialStateProp
		};
		ssrFormState.queue = JSCompiler_inline_result;
		ssrFormState = dispatchSetState.bind(null, currentlyRenderingFiber, JSCompiler_inline_result);
		JSCompiler_inline_result.dispatch = ssrFormState;
		JSCompiler_inline_result = mountStateImpl(!1);
		inRootOrSingleton = dispatchOptimisticSetState.bind(null, currentlyRenderingFiber, !1, JSCompiler_inline_result.queue);
		JSCompiler_inline_result = mountWorkInProgressHook();
		JSCompiler_inline_result$jscomp$0 = {
			state: initialStateProp,
			dispatch: null,
			action,
			pending: null
		};
		JSCompiler_inline_result.queue = JSCompiler_inline_result$jscomp$0;
		ssrFormState = dispatchActionState.bind(null, currentlyRenderingFiber, JSCompiler_inline_result$jscomp$0, inRootOrSingleton, ssrFormState);
		JSCompiler_inline_result$jscomp$0.dispatch = ssrFormState;
		JSCompiler_inline_result.memoizedState = action;
		return [
			initialStateProp,
			ssrFormState,
			!1
		];
	}
	function updateActionState(action) {
		return updateActionStateImpl(updateWorkInProgressHook(), currentHook, action);
	}
	function updateActionStateImpl(stateHook, currentStateHook, action) {
		currentStateHook = updateReducerImpl(stateHook, currentStateHook, actionStateReducer)[0];
		stateHook = updateReducer(basicStateReducer)[0];
		if ("object" === typeof currentStateHook && null !== currentStateHook && "function" === typeof currentStateHook.then) try {
			var state = useThenable(currentStateHook);
		} catch (x) {
			if (x === SuspenseException) throw SuspenseActionException;
			throw x;
		}
		else state = currentStateHook;
		currentStateHook = updateWorkInProgressHook();
		var actionQueue = currentStateHook.queue, dispatch = actionQueue.dispatch;
		action !== currentStateHook.memoizedState && (currentlyRenderingFiber.flags |= 2048, pushSimpleEffect(9, { destroy: void 0 }, actionStateActionEffect.bind(null, actionQueue, action), null));
		return [
			state,
			dispatch,
			stateHook
		];
	}
	function actionStateActionEffect(actionQueue, action) {
		actionQueue.action = action;
	}
	function rerenderActionState(action) {
		var stateHook = updateWorkInProgressHook(), currentStateHook = currentHook;
		if (null !== currentStateHook) return updateActionStateImpl(stateHook, currentStateHook, action);
		updateWorkInProgressHook();
		stateHook = stateHook.memoizedState;
		currentStateHook = updateWorkInProgressHook();
		var dispatch = currentStateHook.queue.dispatch;
		currentStateHook.memoizedState = action;
		return [
			stateHook,
			dispatch,
			!1
		];
	}
	function pushSimpleEffect(tag, inst, create, deps) {
		tag = {
			tag,
			create,
			deps,
			inst,
			next: null
		};
		inst = currentlyRenderingFiber.updateQueue;
		null === inst && (inst = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = inst);
		create = inst.lastEffect;
		null === create ? inst.lastEffect = tag.next = tag : (deps = create.next, create.next = tag, tag.next = deps, inst.lastEffect = tag);
		return tag;
	}
	function updateRef() {
		return updateWorkInProgressHook().memoizedState;
	}
	function mountEffectImpl(fiberFlags, hookFlags, create, deps) {
		var hook = mountWorkInProgressHook();
		currentlyRenderingFiber.flags |= fiberFlags;
		hook.memoizedState = pushSimpleEffect(1 | hookFlags, { destroy: void 0 }, create, void 0 === deps ? null : deps);
	}
	function updateEffectImpl(fiberFlags, hookFlags, create, deps) {
		var hook = updateWorkInProgressHook();
		deps = void 0 === deps ? null : deps;
		var inst = hook.memoizedState.inst;
		null !== currentHook && null !== deps && areHookInputsEqual(deps, currentHook.memoizedState.deps) ? hook.memoizedState = pushSimpleEffect(hookFlags, inst, create, deps) : (currentlyRenderingFiber.flags |= fiberFlags, hook.memoizedState = pushSimpleEffect(1 | hookFlags, inst, create, deps));
	}
	function mountEffect(create, deps) {
		mountEffectImpl(8390656, 8, create, deps);
	}
	function updateEffect(create, deps) {
		updateEffectImpl(2048, 8, create, deps);
	}
	function useEffectEventImpl(payload) {
		currentlyRenderingFiber.flags |= 4;
		var componentUpdateQueue = currentlyRenderingFiber.updateQueue;
		if (null === componentUpdateQueue) componentUpdateQueue = createFunctionComponentUpdateQueue(), currentlyRenderingFiber.updateQueue = componentUpdateQueue, componentUpdateQueue.events = [payload];
		else {
			var events = componentUpdateQueue.events;
			null === events ? componentUpdateQueue.events = [payload] : events.push(payload);
		}
	}
	function updateEvent(callback) {
		var ref = updateWorkInProgressHook().memoizedState;
		useEffectEventImpl({
			ref,
			nextImpl: callback
		});
		return function() {
			if (0 !== (executionContext & 2)) throw Error(formatProdErrorMessage(440));
			return ref.impl.apply(void 0, arguments);
		};
	}
	function updateInsertionEffect(create, deps) {
		return updateEffectImpl(4, 2, create, deps);
	}
	function updateLayoutEffect(create, deps) {
		return updateEffectImpl(4, 4, create, deps);
	}
	function imperativeHandleEffect(create, ref) {
		if ("function" === typeof ref) {
			create = create();
			var refCleanup = ref(create);
			return function() {
				"function" === typeof refCleanup ? refCleanup() : ref(null);
			};
		}
		if (null !== ref && void 0 !== ref) return create = create(), ref.current = create, function() {
			ref.current = null;
		};
	}
	function updateImperativeHandle(ref, create, deps) {
		deps = null !== deps && void 0 !== deps ? deps.concat([ref]) : null;
		updateEffectImpl(4, 4, imperativeHandleEffect.bind(null, create, ref), deps);
	}
	function mountDebugValue() {}
	function updateCallback(callback, deps) {
		var hook = updateWorkInProgressHook();
		deps = void 0 === deps ? null : deps;
		var prevState = hook.memoizedState;
		if (null !== deps && areHookInputsEqual(deps, prevState[1])) return prevState[0];
		hook.memoizedState = [callback, deps];
		return callback;
	}
	function updateMemo(nextCreate, deps) {
		var hook = updateWorkInProgressHook();
		deps = void 0 === deps ? null : deps;
		var prevState = hook.memoizedState;
		if (null !== deps && areHookInputsEqual(deps, prevState[1])) return prevState[0];
		prevState = nextCreate();
		if (shouldDoubleInvokeUserFnsInHooksDEV) {
			setIsStrictModeForDevtools(!0);
			try {
				nextCreate();
			} finally {
				setIsStrictModeForDevtools(!1);
			}
		}
		hook.memoizedState = [prevState, deps];
		return prevState;
	}
	function mountDeferredValueImpl(hook, value, initialValue) {
		if (void 0 === initialValue || 0 !== (renderLanes & 0x40000000) && 0 === (workInProgressRootRenderLanes & 261930)) return hook.memoizedState = value;
		hook.memoizedState = initialValue;
		hook = requestDeferredLane();
		currentlyRenderingFiber.lanes |= hook;
		workInProgressRootSkippedLanes |= hook;
		return initialValue;
	}
	function updateDeferredValueImpl(hook, prevValue, value, initialValue) {
		if (objectIs(value, prevValue)) return value;
		if (null !== currentTreeHiddenStackCursor.current) return hook = mountDeferredValueImpl(hook, value, initialValue), objectIs(hook, prevValue) || (didReceiveUpdate = !0), hook;
		if (0 === (renderLanes & 106) || 0 !== (renderLanes & 0x40000000) && 0 === (workInProgressRootRenderLanes & 261930)) return didReceiveUpdate = !0, hook.memoizedState = value;
		hook = requestDeferredLane();
		currentlyRenderingFiber.lanes |= hook;
		workInProgressRootSkippedLanes |= hook;
		return prevValue;
	}
	function startTransition(fiber, queue, pendingState, finishedState, callback) {
		var previousPriority = ReactDOMSharedInternals.p;
		ReactDOMSharedInternals.p = 0 !== previousPriority && 8 > previousPriority ? previousPriority : 8;
		var prevTransition = ReactSharedInternals.T, currentTransition = {};
		currentTransition.types = null !== prevTransition ? prevTransition.types : null;
		ReactSharedInternals.T = currentTransition;
		dispatchOptimisticSetState(fiber, !1, queue, pendingState);
		try {
			var returnValue = callback(), onStartTransitionFinish = ReactSharedInternals.S;
			null !== onStartTransitionFinish && onStartTransitionFinish(currentTransition, returnValue);
			if (null !== returnValue && "object" === typeof returnValue && "function" === typeof returnValue.then) dispatchSetStateInternal(fiber, queue, chainThenableValue(returnValue, finishedState), requestUpdateLane(fiber));
			else dispatchSetStateInternal(fiber, queue, finishedState, requestUpdateLane(fiber));
		} catch (error) {
			dispatchSetStateInternal(fiber, queue, {
				then: function() {},
				status: "rejected",
				reason: error
			}, requestUpdateLane());
		} finally {
			ReactDOMSharedInternals.p = previousPriority, null !== prevTransition && null !== currentTransition.types && (prevTransition.types = currentTransition.types), ReactSharedInternals.T = prevTransition;
		}
	}
	function noop() {}
	function startHostTransition(formFiber, pendingState, action, formData) {
		if (5 !== formFiber.tag) throw Error(formatProdErrorMessage(476));
		startTransition(formFiber, ensureFormComponentIsStateful(formFiber).queue, pendingState, sharedNotPendingObject, null === action ? noop : function() {
			requestFormReset$1(formFiber);
			return action(formData);
		});
	}
	function ensureFormComponentIsStateful(formFiber) {
		var existingStateHook = formFiber.memoizedState;
		if (null !== existingStateHook) return existingStateHook;
		existingStateHook = {
			memoizedState: sharedNotPendingObject,
			baseState: sharedNotPendingObject,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: basicStateReducer,
				lastRenderedState: sharedNotPendingObject
			},
			next: null
		};
		var initialResetState = {};
		existingStateHook.next = {
			memoizedState: initialResetState,
			baseState: initialResetState,
			baseQueue: null,
			queue: {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: basicStateReducer,
				lastRenderedState: initialResetState
			},
			next: null
		};
		formFiber.memoizedState = existingStateHook;
		formFiber = formFiber.alternate;
		null !== formFiber && (formFiber.memoizedState = existingStateHook);
		return existingStateHook;
	}
	function requestFormReset$1(formFiber) {
		var stateHook = ensureFormComponentIsStateful(formFiber);
		null === stateHook.next && (stateHook = formFiber.alternate.memoizedState);
		dispatchSetStateInternal(formFiber, stateHook.next.queue, {}, requestUpdateLane());
	}
	function useHostTransitionStatus() {
		return readContext(HostTransitionContext);
	}
	function updateId() {
		return updateWorkInProgressHook().memoizedState;
	}
	function updateRefresh() {
		return updateWorkInProgressHook().memoizedState;
	}
	function refreshCache(fiber) {
		for (var provider = fiber.return; null !== provider;) {
			switch (provider.tag) {
				case 24:
				case 3:
					var lane = requestUpdateLane();
					fiber = createUpdate(lane);
					var root$73 = enqueueUpdate(provider, fiber, lane);
					null !== root$73 && (scheduleUpdateOnFiber(root$73, provider, lane), entangleTransitions(root$73, provider, lane));
					provider = { cache: createCache() };
					fiber.payload = provider;
					return;
			}
			provider = provider.return;
		}
	}
	function dispatchReducerAction(fiber, queue, action) {
		var lane = requestUpdateLane();
		action = {
			lane,
			revertLane: 0,
			gesture: null,
			action,
			hasEagerState: !1,
			eagerState: null,
			next: null
		};
		isRenderPhaseUpdate(fiber) ? enqueueRenderPhaseUpdate(queue, action) : (action = enqueueConcurrentHookUpdate(fiber, queue, action, lane), null !== action && (scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane)));
	}
	function dispatchSetState(fiber, queue, action) {
		dispatchSetStateInternal(fiber, queue, action, requestUpdateLane());
	}
	function dispatchSetStateInternal(fiber, queue, action, lane) {
		var update = {
			lane,
			revertLane: 0,
			gesture: null,
			action,
			hasEagerState: !1,
			eagerState: null,
			next: null
		};
		if (isRenderPhaseUpdate(fiber)) enqueueRenderPhaseUpdate(queue, update);
		else {
			var alternate = fiber.alternate;
			if (0 === fiber.lanes && (null === alternate || 0 === alternate.lanes) && (alternate = queue.lastRenderedReducer, null !== alternate)) try {
				var currentState = queue.lastRenderedState, eagerState = alternate(currentState, action);
				update.hasEagerState = !0;
				update.eagerState = eagerState;
				if (objectIs(eagerState, currentState)) return enqueueUpdate$1(fiber, queue, update, 0), null === workInProgressRoot && finishQueueingConcurrentUpdates(), !1;
			} catch (error) {}
			action = enqueueConcurrentHookUpdate(fiber, queue, update, lane);
			if (null !== action) return scheduleUpdateOnFiber(action, fiber, lane), entangleTransitionUpdate(action, queue, lane), !0;
		}
		return !1;
	}
	function dispatchOptimisticSetState(fiber, throwIfDuringRender, queue, action) {
		action = {
			lane: 2,
			revertLane: requestTransitionLane(),
			gesture: null,
			action,
			hasEagerState: !1,
			eagerState: null,
			next: null
		};
		if (isRenderPhaseUpdate(fiber)) {
			if (throwIfDuringRender) throw Error(formatProdErrorMessage(479));
		} else throwIfDuringRender = enqueueConcurrentHookUpdate(fiber, queue, action, 2), null !== throwIfDuringRender && scheduleUpdateOnFiber(throwIfDuringRender, fiber, 2);
	}
	function isRenderPhaseUpdate(fiber) {
		var alternate = fiber.alternate;
		return fiber === currentlyRenderingFiber || null !== alternate && alternate === currentlyRenderingFiber;
	}
	function enqueueRenderPhaseUpdate(queue, update) {
		didScheduleRenderPhaseUpdateDuringThisPass = didScheduleRenderPhaseUpdate = !0;
		var pending = queue.pending;
		null === pending ? update.next = update : (update.next = pending.next, pending.next = update);
		queue.pending = update;
	}
	function entangleTransitionUpdate(root, queue, lane) {
		if (0 !== (lane & 4194048)) {
			var queueLanes = queue.lanes;
			queueLanes &= root.pendingLanes;
			lane |= queueLanes;
			queue.lanes = lane;
			markRootEntangled(root, lane);
		}
	}
	var ContextOnlyDispatcher = {
		readContext,
		use,
		useCallback: throwInvalidHookError,
		useContext: throwInvalidHookError,
		useEffect: throwInvalidHookError,
		useImperativeHandle: throwInvalidHookError,
		useLayoutEffect: throwInvalidHookError,
		useInsertionEffect: throwInvalidHookError,
		useMemo: throwInvalidHookError,
		useReducer: throwInvalidHookError,
		useRef: throwInvalidHookError,
		useState: throwInvalidHookError,
		useDebugValue: throwInvalidHookError,
		useDeferredValue: throwInvalidHookError,
		useTransition: throwInvalidHookError,
		useSyncExternalStore: throwInvalidHookError,
		useId: throwInvalidHookError,
		useHostTransitionStatus: throwInvalidHookError,
		useFormState: throwInvalidHookError,
		useActionState: throwInvalidHookError,
		useOptimistic: throwInvalidHookError,
		useMemoCache: throwInvalidHookError,
		useCacheRefresh: throwInvalidHookError,
		useEffectEvent: throwInvalidHookError
	};
	var HooksDispatcherOnMount = {
		readContext,
		use,
		useCallback: function(callback, deps) {
			mountWorkInProgressHook().memoizedState = [callback, void 0 === deps ? null : deps];
			return callback;
		},
		useContext: readContext,
		useEffect: mountEffect,
		useImperativeHandle: function(ref, create, deps) {
			deps = null !== deps && void 0 !== deps ? deps.concat([ref]) : null;
			mountEffectImpl(4194308, 4, imperativeHandleEffect.bind(null, create, ref), deps);
		},
		useLayoutEffect: function(create, deps) {
			return mountEffectImpl(4194308, 4, create, deps);
		},
		useInsertionEffect: function(create, deps) {
			mountEffectImpl(4, 2, create, deps);
		},
		useMemo: function(nextCreate, deps) {
			var hook = mountWorkInProgressHook();
			deps = void 0 === deps ? null : deps;
			var nextValue = nextCreate();
			if (shouldDoubleInvokeUserFnsInHooksDEV) {
				setIsStrictModeForDevtools(!0);
				try {
					nextCreate();
				} finally {
					setIsStrictModeForDevtools(!1);
				}
			}
			hook.memoizedState = [nextValue, deps];
			return nextValue;
		},
		useReducer: function(reducer, initialArg, init) {
			var hook = mountWorkInProgressHook();
			if (void 0 !== init) {
				var initialState = init(initialArg);
				if (shouldDoubleInvokeUserFnsInHooksDEV) {
					setIsStrictModeForDevtools(!0);
					try {
						init(initialArg);
					} finally {
						setIsStrictModeForDevtools(!1);
					}
				}
			} else initialState = initialArg;
			hook.memoizedState = hook.baseState = initialState;
			reducer = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: reducer,
				lastRenderedState: initialState
			};
			hook.queue = reducer;
			reducer = reducer.dispatch = dispatchReducerAction.bind(null, currentlyRenderingFiber, reducer);
			return [hook.memoizedState, reducer];
		},
		useRef: function(initialValue) {
			var hook = mountWorkInProgressHook();
			initialValue = { current: initialValue };
			return hook.memoizedState = initialValue;
		},
		useState: function(initialState) {
			initialState = mountStateImpl(initialState);
			var queue = initialState.queue, dispatch = dispatchSetState.bind(null, currentlyRenderingFiber, queue);
			queue.dispatch = dispatch;
			return [initialState.memoizedState, dispatch];
		},
		useDebugValue: mountDebugValue,
		useDeferredValue: function(value, initialValue) {
			return mountDeferredValueImpl(mountWorkInProgressHook(), value, initialValue);
		},
		useTransition: function() {
			var stateHook = mountStateImpl(!1);
			stateHook = startTransition.bind(null, currentlyRenderingFiber, stateHook.queue, !0, !1);
			mountWorkInProgressHook().memoizedState = stateHook;
			return [!1, stateHook];
		},
		useSyncExternalStore: function(subscribe, getSnapshot, getServerSnapshot) {
			var fiber = currentlyRenderingFiber, hook = mountWorkInProgressHook();
			if (isHydrating) {
				if (void 0 === getServerSnapshot) throw Error(formatProdErrorMessage(407));
				getServerSnapshot = getServerSnapshot();
			} else {
				getServerSnapshot = getSnapshot();
				if (null === workInProgressRoot) throw Error(formatProdErrorMessage(349));
				0 !== (workInProgressRootRenderLanes & 127) || pushStoreConsistencyCheck(fiber, getSnapshot, getServerSnapshot);
			}
			hook.memoizedState = getServerSnapshot;
			var inst = {
				value: getServerSnapshot,
				getSnapshot
			};
			hook.queue = inst;
			mountEffect(subscribeToStore.bind(null, fiber, inst, subscribe), [subscribe]);
			fiber.flags |= 2048;
			pushSimpleEffect(9, { destroy: void 0 }, updateStoreInstance.bind(null, fiber, inst, getServerSnapshot, getSnapshot), null);
			return getServerSnapshot;
		},
		useId: function() {
			var hook = mountWorkInProgressHook(), identifierPrefix = workInProgressRoot.identifierPrefix;
			if (isHydrating) {
				var JSCompiler_inline_result = treeContextOverflow;
				var idWithLeadingBit = treeContextId;
				JSCompiler_inline_result = (idWithLeadingBit & ~(1 << 32 - clz32(idWithLeadingBit) - 1)).toString(32) + JSCompiler_inline_result;
				identifierPrefix = "_" + identifierPrefix + "R_" + JSCompiler_inline_result;
				JSCompiler_inline_result = localIdCounter++;
				0 < JSCompiler_inline_result && (identifierPrefix += "H" + JSCompiler_inline_result.toString(32));
				identifierPrefix += "_";
			} else JSCompiler_inline_result = globalClientIdCounter++, identifierPrefix = "_" + identifierPrefix + "r_" + JSCompiler_inline_result.toString(32) + "_";
			return hook.memoizedState = identifierPrefix;
		},
		useHostTransitionStatus,
		useFormState: mountActionState,
		useActionState: mountActionState,
		useOptimistic: function(passthrough) {
			var hook = mountWorkInProgressHook();
			hook.memoizedState = hook.baseState = passthrough;
			var queue = {
				pending: null,
				lanes: 0,
				dispatch: null,
				lastRenderedReducer: null,
				lastRenderedState: null
			};
			hook.queue = queue;
			hook = dispatchOptimisticSetState.bind(null, currentlyRenderingFiber, !0, queue);
			queue.dispatch = hook;
			return [passthrough, hook];
		},
		useMemoCache,
		useCacheRefresh: function() {
			return mountWorkInProgressHook().memoizedState = refreshCache.bind(null, currentlyRenderingFiber);
		},
		useEffectEvent: function(callback) {
			var hook = mountWorkInProgressHook(), ref = { impl: callback };
			hook.memoizedState = ref;
			return function() {
				if (0 !== (executionContext & 2)) throw Error(formatProdErrorMessage(440));
				return ref.impl.apply(void 0, arguments);
			};
		}
	};
	var HooksDispatcherOnUpdate = {
		readContext,
		use,
		useCallback: updateCallback,
		useContext: readContext,
		useEffect: updateEffect,
		useImperativeHandle: updateImperativeHandle,
		useInsertionEffect: updateInsertionEffect,
		useLayoutEffect: updateLayoutEffect,
		useMemo: updateMemo,
		useReducer: updateReducer,
		useRef: updateRef,
		useState: function() {
			return updateReducer(basicStateReducer);
		},
		useDebugValue: mountDebugValue,
		useDeferredValue: function(value, initialValue) {
			return updateDeferredValueImpl(updateWorkInProgressHook(), currentHook.memoizedState, value, initialValue);
		},
		useTransition: function() {
			var booleanOrThenable = updateReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
			return ["boolean" === typeof booleanOrThenable ? booleanOrThenable : useThenable(booleanOrThenable), start];
		},
		useSyncExternalStore: updateSyncExternalStore,
		useId: updateId,
		useHostTransitionStatus,
		useFormState: updateActionState,
		useActionState: updateActionState,
		useOptimistic: function(passthrough, reducer) {
			return updateOptimisticImpl(updateWorkInProgressHook(), currentHook, passthrough, reducer);
		},
		useMemoCache,
		useCacheRefresh: updateRefresh,
		useEffectEvent: updateEvent
	};
	var HooksDispatcherOnRerender = {
		readContext,
		use,
		useCallback: updateCallback,
		useContext: readContext,
		useEffect: updateEffect,
		useImperativeHandle: updateImperativeHandle,
		useInsertionEffect: updateInsertionEffect,
		useLayoutEffect: updateLayoutEffect,
		useMemo: updateMemo,
		useReducer: rerenderReducer,
		useRef: updateRef,
		useState: function() {
			return rerenderReducer(basicStateReducer);
		},
		useDebugValue: mountDebugValue,
		useDeferredValue: function(value, initialValue) {
			var hook = updateWorkInProgressHook();
			return null === currentHook ? mountDeferredValueImpl(hook, value, initialValue) : updateDeferredValueImpl(hook, currentHook.memoizedState, value, initialValue);
		},
		useTransition: function() {
			var booleanOrThenable = rerenderReducer(basicStateReducer)[0], start = updateWorkInProgressHook().memoizedState;
			return ["boolean" === typeof booleanOrThenable ? booleanOrThenable : useThenable(booleanOrThenable), start];
		},
		useSyncExternalStore: updateSyncExternalStore,
		useId: updateId,
		useHostTransitionStatus,
		useFormState: rerenderActionState,
		useActionState: rerenderActionState,
		useOptimistic: function(passthrough, reducer) {
			var hook = updateWorkInProgressHook();
			if (null !== currentHook) return updateOptimisticImpl(hook, currentHook, passthrough, reducer);
			hook.baseState = passthrough;
			return [passthrough, hook.queue.dispatch];
		},
		useMemoCache,
		useCacheRefresh: updateRefresh,
		useEffectEvent: updateEvent
	};
	function applyDerivedStateFromProps(workInProgress, ctor, getDerivedStateFromProps, nextProps) {
		ctor = workInProgress.memoizedState;
		getDerivedStateFromProps = getDerivedStateFromProps(nextProps, ctor);
		getDerivedStateFromProps = null === getDerivedStateFromProps || void 0 === getDerivedStateFromProps ? ctor : assign({}, ctor, getDerivedStateFromProps);
		workInProgress.memoizedState = getDerivedStateFromProps;
		0 === workInProgress.lanes && (workInProgress.updateQueue.baseState = getDerivedStateFromProps);
	}
	var classComponentUpdater = {
		enqueueSetState: function(inst, payload, callback) {
			inst = inst._reactInternals;
			var lane = requestUpdateLane(), update = createUpdate(lane);
			update.payload = payload;
			void 0 !== callback && null !== callback && (update.callback = callback);
			payload = enqueueUpdate(inst, update, lane);
			null !== payload && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
		},
		enqueueReplaceState: function(inst, payload, callback) {
			inst = inst._reactInternals;
			var lane = requestUpdateLane(), update = createUpdate(lane);
			update.tag = 1;
			update.payload = payload;
			void 0 !== callback && null !== callback && (update.callback = callback);
			payload = enqueueUpdate(inst, update, lane);
			null !== payload && (scheduleUpdateOnFiber(payload, inst, lane), entangleTransitions(payload, inst, lane));
		},
		enqueueForceUpdate: function(inst, callback) {
			inst = inst._reactInternals;
			var lane = requestUpdateLane(), update = createUpdate(lane);
			update.tag = 2;
			void 0 !== callback && null !== callback && (update.callback = callback);
			callback = enqueueUpdate(inst, update, lane);
			null !== callback && (scheduleUpdateOnFiber(callback, inst, lane), entangleTransitions(callback, inst, lane));
		}
	};
	function checkShouldComponentUpdate(workInProgress, ctor, oldProps, newProps, oldState, newState, nextContext) {
		workInProgress = workInProgress.stateNode;
		return "function" === typeof workInProgress.shouldComponentUpdate ? workInProgress.shouldComponentUpdate(newProps, newState, nextContext) : ctor.prototype && ctor.prototype.isPureReactComponent ? !shallowEqual(oldProps, newProps) || !shallowEqual(oldState, newState) : !0;
	}
	function callComponentWillReceiveProps(workInProgress, instance, newProps, nextContext) {
		workInProgress = instance.state;
		"function" === typeof instance.componentWillReceiveProps && instance.componentWillReceiveProps(newProps, nextContext);
		"function" === typeof instance.UNSAFE_componentWillReceiveProps && instance.UNSAFE_componentWillReceiveProps(newProps, nextContext);
		instance.state !== workInProgress && classComponentUpdater.enqueueReplaceState(instance, instance.state, null);
	}
	function resolveClassComponentProps(Component, baseProps) {
		var newProps = baseProps;
		if ("ref" in baseProps) {
			newProps = {};
			for (var propName in baseProps) "ref" !== propName && (newProps[propName] = baseProps[propName]);
		}
		if (Component = Component.defaultProps) {
			newProps === baseProps && (newProps = assign({}, newProps));
			for (var propName$77 in Component) void 0 === newProps[propName$77] && (newProps[propName$77] = Component[propName$77]);
		}
		return newProps;
	}
	function defaultOnUncaughtError(error) {
		reportGlobalError(error);
	}
	function defaultOnCaughtError(error) {
		console.error(error);
	}
	function defaultOnRecoverableError(error) {
		reportGlobalError(error);
	}
	function logUncaughtError(root, errorInfo) {
		try {
			(0, root.onUncaughtError)(errorInfo.value, { componentStack: errorInfo.stack });
		} catch (e$78) {
			setTimeout(function() {
				throw e$78;
			});
		}
	}
	function logCaughtError(root, boundary, errorInfo) {
		try {
			(0, root.onCaughtError)(errorInfo.value, {
				componentStack: errorInfo.stack,
				errorBoundary: 1 === boundary.tag ? boundary.stateNode : null
			});
		} catch (e$79) {
			setTimeout(function() {
				throw e$79;
			});
		}
	}
	function createRootErrorUpdate(root, errorInfo, lane) {
		lane = createUpdate(lane);
		lane.tag = 3;
		lane.payload = { element: null };
		lane.callback = function() {
			logUncaughtError(root, errorInfo);
		};
		return lane;
	}
	function createClassErrorUpdate(lane) {
		lane = createUpdate(lane);
		lane.tag = 3;
		return lane;
	}
	function initializeClassErrorUpdate(update, root, fiber, errorInfo) {
		var getDerivedStateFromError = fiber.type.getDerivedStateFromError;
		if ("function" === typeof getDerivedStateFromError) {
			var error = errorInfo.value;
			update.payload = function() {
				return getDerivedStateFromError(error);
			};
			update.callback = function() {
				logCaughtError(root, fiber, errorInfo);
			};
		}
		var inst = fiber.stateNode;
		null !== inst && "function" === typeof inst.componentDidCatch && (update.callback = function() {
			logCaughtError(root, fiber, errorInfo);
			"function" !== typeof getDerivedStateFromError && (null === legacyErrorBoundariesThatAlreadyFailed ? legacyErrorBoundariesThatAlreadyFailed = /* @__PURE__ */ new Set([this]) : legacyErrorBoundariesThatAlreadyFailed.add(this));
			var stack = errorInfo.stack;
			this.componentDidCatch(errorInfo.value, { componentStack: null !== stack ? stack : "" });
		});
	}
	function throwException(root, returnFiber, sourceFiber, value, rootRenderLanes) {
		sourceFiber.flags |= 32768;
		if (null !== value && "object" === typeof value && "function" === typeof value.then) {
			returnFiber = sourceFiber.alternate;
			null !== returnFiber && propagateParentContextChanges(returnFiber, sourceFiber, rootRenderLanes, !0);
			sourceFiber = suspenseHandlerStackCursor.current;
			if (null !== sourceFiber) {
				switch (sourceFiber.tag) {
					case 31:
					case 13:
					case 19: return null === shellBoundary ? renderDidSuspendDelayIfPossible() : null === sourceFiber.alternate && 0 === workInProgressRootExitStatus && (workInProgressRootExitStatus = 3), sourceFiber.flags &= -257, sourceFiber.flags |= 65536, sourceFiber.lanes = rootRenderLanes, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, null === returnFiber ? sourceFiber.updateQueue = /* @__PURE__ */ new Set([value]) : returnFiber.add(value), attachPingListener(root, value, rootRenderLanes)), !1;
					case 22: return sourceFiber.flags |= 65536, value === noopSuspenseyCommitThenable ? sourceFiber.flags |= 16384 : (returnFiber = sourceFiber.updateQueue, null === returnFiber ? (returnFiber = {
						transitions: null,
						markerInstances: null,
						retryQueue: /* @__PURE__ */ new Set([value])
					}, sourceFiber.updateQueue = returnFiber) : (sourceFiber = returnFiber.retryQueue, null === sourceFiber ? returnFiber.retryQueue = /* @__PURE__ */ new Set([value]) : sourceFiber.add(value)), attachPingListener(root, value, rootRenderLanes)), !1;
				}
				throw Error(formatProdErrorMessage(435, sourceFiber.tag));
			}
			attachPingListener(root, value, rootRenderLanes);
			renderDidSuspendDelayIfPossible();
			return !1;
		}
		if (isHydrating) return returnFiber = suspenseHandlerStackCursor.current, null !== returnFiber ? (0 === (returnFiber.flags & 65536) && (returnFiber.flags |= 256), returnFiber.flags |= 65536, returnFiber.lanes = rootRenderLanes, value !== HydrationMismatchException && (root = Error(formatProdErrorMessage(422), { cause: value }), queueHydrationError(createCapturedValueAtFiber(root, sourceFiber)))) : (value !== HydrationMismatchException && (returnFiber = Error(formatProdErrorMessage(423), { cause: value }), queueHydrationError(createCapturedValueAtFiber(returnFiber, sourceFiber))), root = root.current.alternate, root.flags |= 65536, rootRenderLanes &= -rootRenderLanes, root.lanes |= rootRenderLanes, value = createCapturedValueAtFiber(value, sourceFiber), rootRenderLanes = createRootErrorUpdate(root.stateNode, value, rootRenderLanes), enqueueCapturedUpdate(root, rootRenderLanes), 4 !== workInProgressRootExitStatus && (workInProgressRootExitStatus = 2)), !1;
		var wrapperError = Error(formatProdErrorMessage(520), { cause: value });
		wrapperError = createCapturedValueAtFiber(wrapperError, sourceFiber);
		null === workInProgressRootConcurrentErrors ? workInProgressRootConcurrentErrors = [wrapperError] : workInProgressRootConcurrentErrors.push(wrapperError);
		4 !== workInProgressRootExitStatus && (workInProgressRootExitStatus = 2);
		if (null === returnFiber) return !0;
		value = createCapturedValueAtFiber(value, sourceFiber);
		sourceFiber = returnFiber;
		do {
			switch (sourceFiber.tag) {
				case 3: return sourceFiber.flags |= 65536, root = rootRenderLanes & -rootRenderLanes, sourceFiber.lanes |= root, root = createRootErrorUpdate(sourceFiber.stateNode, value, root), enqueueCapturedUpdate(sourceFiber, root), !1;
				case 1:
					returnFiber = sourceFiber.type;
					wrapperError = sourceFiber.stateNode;
					if (0 === (sourceFiber.flags & 128) && ("function" === typeof returnFiber.getDerivedStateFromError || null !== wrapperError && "function" === typeof wrapperError.componentDidCatch && (null === legacyErrorBoundariesThatAlreadyFailed || !legacyErrorBoundariesThatAlreadyFailed.has(wrapperError)))) return sourceFiber.flags |= 65536, rootRenderLanes &= -rootRenderLanes, sourceFiber.lanes |= rootRenderLanes, rootRenderLanes = createClassErrorUpdate(rootRenderLanes), initializeClassErrorUpdate(rootRenderLanes, root, sourceFiber, value), enqueueCapturedUpdate(sourceFiber, rootRenderLanes), !1;
					break;
				case 22: if (null !== sourceFiber.memoizedState) return sourceFiber.flags |= 65536, !1;
			}
			sourceFiber = sourceFiber.return;
		} while (null !== sourceFiber);
		return !1;
	}
	var SelectiveHydrationException = Error(formatProdErrorMessage(461));
	var didReceiveUpdate = !1;
	function reconcileChildren(current, workInProgress, nextChildren, renderLanes) {
		workInProgress.child = null === current ? mountChildFibers(workInProgress, null, nextChildren, renderLanes) : reconcileChildFibers(workInProgress, current.child, nextChildren, renderLanes);
	}
	function updateForwardRef(current, workInProgress, Component, nextProps, renderLanes) {
		Component = Component.render;
		var ref = workInProgress.ref;
		if ("ref" in nextProps) {
			var propsWithoutRef = {};
			for (var key in nextProps) "ref" !== key && (propsWithoutRef[key] = nextProps[key]);
		} else propsWithoutRef = nextProps;
		prepareToReadContext(workInProgress);
		nextProps = renderWithHooks(current, workInProgress, Component, propsWithoutRef, ref, renderLanes);
		key = checkDidRenderIdHook();
		if (null !== current && !didReceiveUpdate) return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		isHydrating && key && pushMaterializedTreeId(workInProgress);
		workInProgress.flags |= 1;
		reconcileChildren(current, workInProgress, nextProps, renderLanes);
		return workInProgress.child;
	}
	function updateMemoComponent(current, workInProgress, Component, nextProps, renderLanes) {
		if (null === current) {
			var type = Component.type;
			if ("function" === typeof type && !shouldConstruct(type) && void 0 === type.defaultProps && null === Component.compare) return workInProgress.tag = 15, workInProgress.type = type, updateSimpleMemoComponent(current, workInProgress, type, nextProps, renderLanes);
			current = createFiberFromTypeAndProps(Component.type, null, nextProps, workInProgress, workInProgress.mode, renderLanes);
			current.ref = workInProgress.ref;
			current.return = workInProgress;
			return workInProgress.child = current;
		}
		type = current.child;
		if (!checkScheduledUpdateOrContext(current, renderLanes)) {
			var prevProps = type.memoizedProps;
			Component = Component.compare;
			Component = null !== Component ? Component : shallowEqual;
			if (Component(prevProps, nextProps) && current.ref === workInProgress.ref) return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		}
		workInProgress.flags |= 1;
		current = createWorkInProgress(type, nextProps);
		current.ref = workInProgress.ref;
		current.return = workInProgress;
		return workInProgress.child = current;
	}
	function updateSimpleMemoComponent(current, workInProgress, Component, nextProps, renderLanes) {
		if (null !== current) {
			var prevProps = current.memoizedProps;
			if (shallowEqual(prevProps, nextProps) && current.ref === workInProgress.ref) if (didReceiveUpdate = !1, workInProgress.pendingProps = nextProps = prevProps, checkScheduledUpdateOrContext(current, renderLanes)) 0 !== (current.flags & 131072) && (didReceiveUpdate = !0);
			else return workInProgress.lanes = current.lanes, bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		}
		return updateFunctionComponent(current, workInProgress, Component, nextProps, renderLanes);
	}
	function updateOffscreenComponent(current, workInProgress, renderLanes, nextProps) {
		var nextChildren = nextProps.children, prevState = null !== current ? current.memoizedState : null;
		null === current && null === workInProgress.stateNode && (workInProgress.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		});
		if ("hidden" === nextProps.mode) {
			if (0 !== (workInProgress.flags & 128)) {
				prevState = null !== prevState ? prevState.baseLanes | renderLanes : renderLanes;
				if (null !== current) {
					nextProps = workInProgress.child = current.child;
					for (nextChildren = 0; null !== nextProps;) nextChildren = nextChildren | nextProps.lanes | nextProps.childLanes, nextProps = nextProps.sibling;
					nextProps = nextChildren & ~prevState;
				} else nextProps = 0, workInProgress.child = null;
				return deferHiddenOffscreenComponent(current, workInProgress, prevState, renderLanes, nextProps);
			}
			if (0 !== (renderLanes & 536870912)) workInProgress.memoizedState = {
				baseLanes: 0,
				cachePool: null
			}, null !== current && pushTransition(workInProgress, null !== prevState ? prevState.cachePool : null), null !== prevState ? pushHiddenContext(workInProgress, prevState) : reuseHiddenContextOnStack(), pushOffscreenSuspenseHandler(workInProgress);
			else return nextProps = workInProgress.lanes = 536870912, deferHiddenOffscreenComponent(current, workInProgress, null !== prevState ? prevState.baseLanes | renderLanes : renderLanes, renderLanes, nextProps);
		} else null !== prevState ? (pushTransition(workInProgress, prevState.cachePool), pushHiddenContext(workInProgress, prevState), reuseSuspenseHandlerOnStack(), workInProgress.memoizedState = null) : (null !== current && pushTransition(workInProgress, null), reuseHiddenContextOnStack(), reuseSuspenseHandlerOnStack());
		reconcileChildren(current, workInProgress, nextChildren, renderLanes);
		return workInProgress.child;
	}
	function bailoutOffscreenComponent(current, workInProgress) {
		null !== current && 22 === current.tag || null !== workInProgress.stateNode || (workInProgress.stateNode = {
			_visibility: 1,
			_pendingMarkers: null,
			_retryCache: null,
			_transitions: null
		});
		return workInProgress.sibling;
	}
	function deferHiddenOffscreenComponent(current, workInProgress, nextBaseLanes, renderLanes, remainingChildLanes) {
		var JSCompiler_inline_result = peekCacheFromPool();
		JSCompiler_inline_result = null === JSCompiler_inline_result ? null : {
			parent: CacheContext._currentValue,
			pool: JSCompiler_inline_result
		};
		workInProgress.memoizedState = {
			baseLanes: nextBaseLanes,
			cachePool: JSCompiler_inline_result
		};
		null !== current && pushTransition(workInProgress, null);
		reuseHiddenContextOnStack();
		pushOffscreenSuspenseHandler(workInProgress);
		null !== current && propagateParentContextChanges(current, workInProgress, renderLanes, !0);
		workInProgress.childLanes = remainingChildLanes;
		return null;
	}
	function mountActivityChildren(workInProgress, nextProps) {
		nextProps = mountWorkInProgressOffscreenFiber({
			mode: nextProps.mode,
			children: nextProps.children
		}, workInProgress.mode);
		nextProps.ref = workInProgress.ref;
		workInProgress.child = nextProps;
		nextProps.return = workInProgress;
		return nextProps;
	}
	function retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes) {
		reconcileChildFibers(workInProgress, current.child, null, renderLanes);
		current = mountActivityChildren(workInProgress, workInProgress.pendingProps);
		current.flags |= 2;
		popSuspenseHandler(workInProgress);
		workInProgress.memoizedState = null;
		return current;
	}
	function updateActivityComponent(current, workInProgress, renderLanes) {
		var nextProps = workInProgress.pendingProps, didSuspend = 0 !== (workInProgress.flags & 128);
		workInProgress.flags &= -129;
		if (null === current) {
			if (isHydrating) {
				if ("hidden" === nextProps.mode) return current = mountActivityChildren(workInProgress, nextProps), workInProgress.lanes = 536870912, current.memoizedState = {
					baseLanes: 0,
					cachePool: null
				}, bailoutOffscreenComponent(null, current);
				pushDehydratedActivitySuspenseHandler(workInProgress);
				(current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(current, rootOrSingletonContext), current = null !== current && "&" === current.data ? current : null, null !== current && (workInProgress.memoizedState = {
					dehydrated: current,
					treeContext: null !== treeContextProvider ? {
						id: treeContextId,
						overflow: treeContextOverflow
					} : null,
					retryLane: 536870912,
					hydrationErrors: null
				}, renderLanes = createFiberFromDehydratedFragment(current), renderLanes.return = workInProgress, workInProgress.child = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null)) : current = null;
				if (null === current) throw throwOnHydrationMismatch(workInProgress);
				workInProgress.lanes = 536870912;
				return null;
			}
			return mountActivityChildren(workInProgress, nextProps);
		}
		var prevState = current.memoizedState;
		if (null !== prevState) {
			var dehydrated = prevState.dehydrated;
			pushDehydratedActivitySuspenseHandler(workInProgress);
			if (didSuspend) if (workInProgress.flags & 256) workInProgress.flags &= -257, workInProgress = retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes);
			else if (null !== workInProgress.memoizedState) workInProgress.child = current.child, workInProgress.flags |= 128, workInProgress = null;
			else throw Error(formatProdErrorMessage(558));
			else if (didReceiveUpdate || propagateParentContextChanges(current, workInProgress, renderLanes, !1), didSuspend = 0 !== (renderLanes & current.childLanes), didReceiveUpdate || didSuspend) {
				if (null === currentTreeHiddenStackCursor.current) {
					nextProps = workInProgressRoot;
					if (null !== nextProps && (dehydrated = getBumpedLaneForHydration(nextProps, renderLanes), 0 !== dehydrated && dehydrated !== prevState.retryLane)) throw prevState.retryLane = dehydrated, enqueueConcurrentRenderForLane(current, dehydrated), scheduleUpdateOnFiber(nextProps, current, dehydrated), SelectiveHydrationException;
					renderDidSuspendDelayIfPossible();
				}
				workInProgress = retryActivityComponentWithoutHydrating(current, workInProgress, renderLanes);
			} else current = prevState.treeContext, nextHydratableInstance = getNextHydratable(dehydrated.nextSibling), hydrationParentFiber = workInProgress, isHydrating = !0, hydrationErrors = null, rootOrSingletonContext = !1, null !== current && restoreSuspendedTreeContext(workInProgress, current), workInProgress = mountActivityChildren(workInProgress, nextProps), workInProgress.flags |= 0x8001000;
			return workInProgress;
		}
		current = createWorkInProgress(current.child, {
			mode: nextProps.mode,
			children: nextProps.children
		});
		current.ref = workInProgress.ref;
		workInProgress.child = current;
		current.return = workInProgress;
		return current;
	}
	function markRef(current, workInProgress) {
		var ref = workInProgress.ref;
		if (null === ref) null !== current && null !== current.ref && (workInProgress.flags |= 4194816);
		else {
			if ("function" !== typeof ref && "object" !== typeof ref) throw Error(formatProdErrorMessage(284));
			if (null === current || current.ref !== ref) workInProgress.flags |= 4194816;
		}
	}
	function updateFunctionComponent(current, workInProgress, Component, nextProps, renderLanes) {
		prepareToReadContext(workInProgress);
		Component = renderWithHooks(current, workInProgress, Component, nextProps, void 0, renderLanes);
		nextProps = checkDidRenderIdHook();
		if (null !== current && !didReceiveUpdate) return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		isHydrating && nextProps && pushMaterializedTreeId(workInProgress);
		workInProgress.flags |= 1;
		reconcileChildren(current, workInProgress, Component, renderLanes);
		return workInProgress.child;
	}
	function replayFunctionComponent(current, workInProgress, nextProps, Component, secondArg, renderLanes) {
		prepareToReadContext(workInProgress);
		workInProgress.updateQueue = null;
		nextProps = renderWithHooksAgain(workInProgress, Component, nextProps, secondArg);
		finishRenderingHooks(current);
		Component = checkDidRenderIdHook();
		if (null !== current && !didReceiveUpdate) return bailoutHooks(current, workInProgress, renderLanes), bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		isHydrating && Component && pushMaterializedTreeId(workInProgress);
		workInProgress.flags |= 1;
		reconcileChildren(current, workInProgress, nextProps, renderLanes);
		return workInProgress.child;
	}
	function updateClassComponent(current, workInProgress, Component, nextProps, renderLanes) {
		prepareToReadContext(workInProgress);
		if (null === workInProgress.stateNode) {
			var context = emptyContextObject, contextType = Component.contextType;
			"object" === typeof contextType && null !== contextType && (context = readContext(contextType));
			context = new Component(nextProps, context);
			workInProgress.memoizedState = null !== context.state && void 0 !== context.state ? context.state : null;
			context.updater = classComponentUpdater;
			workInProgress.stateNode = context;
			context._reactInternals = workInProgress;
			context = workInProgress.stateNode;
			context.props = nextProps;
			context.state = workInProgress.memoizedState;
			context.refs = {};
			initializeUpdateQueue(workInProgress);
			contextType = Component.contextType;
			context.context = "object" === typeof contextType && null !== contextType ? readContext(contextType) : emptyContextObject;
			context.state = workInProgress.memoizedState;
			contextType = Component.getDerivedStateFromProps;
			"function" === typeof contextType && (applyDerivedStateFromProps(workInProgress, Component, contextType, nextProps), context.state = workInProgress.memoizedState);
			"function" === typeof Component.getDerivedStateFromProps || "function" === typeof context.getSnapshotBeforeUpdate || "function" !== typeof context.UNSAFE_componentWillMount && "function" !== typeof context.componentWillMount || (contextType = context.state, "function" === typeof context.componentWillMount && context.componentWillMount(), "function" === typeof context.UNSAFE_componentWillMount && context.UNSAFE_componentWillMount(), contextType !== context.state && classComponentUpdater.enqueueReplaceState(context, context.state, null), processUpdateQueue(workInProgress, nextProps, context, renderLanes), suspendIfUpdateReadFromEntangledAsyncAction(), context.state = workInProgress.memoizedState);
			"function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308);
			nextProps = !0;
		} else if (null === current) {
			context = workInProgress.stateNode;
			var unresolvedOldProps = workInProgress.memoizedProps, oldProps = resolveClassComponentProps(Component, unresolvedOldProps);
			context.props = oldProps;
			var oldContext = context.context, contextType$jscomp$0 = Component.contextType;
			contextType = emptyContextObject;
			"object" === typeof contextType$jscomp$0 && null !== contextType$jscomp$0 && (contextType = readContext(contextType$jscomp$0));
			var getDerivedStateFromProps = Component.getDerivedStateFromProps;
			contextType$jscomp$0 = "function" === typeof getDerivedStateFromProps || "function" === typeof context.getSnapshotBeforeUpdate;
			unresolvedOldProps = workInProgress.pendingProps !== unresolvedOldProps;
			contextType$jscomp$0 || "function" !== typeof context.UNSAFE_componentWillReceiveProps && "function" !== typeof context.componentWillReceiveProps || (unresolvedOldProps || oldContext !== contextType) && callComponentWillReceiveProps(workInProgress, context, nextProps, contextType);
			hasForceUpdate = !1;
			var oldState = workInProgress.memoizedState;
			context.state = oldState;
			processUpdateQueue(workInProgress, nextProps, context, renderLanes);
			suspendIfUpdateReadFromEntangledAsyncAction();
			oldContext = workInProgress.memoizedState;
			unresolvedOldProps || oldState !== oldContext || hasForceUpdate ? ("function" === typeof getDerivedStateFromProps && (applyDerivedStateFromProps(workInProgress, Component, getDerivedStateFromProps, nextProps), oldContext = workInProgress.memoizedState), (oldProps = hasForceUpdate || checkShouldComponentUpdate(workInProgress, Component, oldProps, nextProps, oldState, oldContext, contextType)) ? (contextType$jscomp$0 || "function" !== typeof context.UNSAFE_componentWillMount && "function" !== typeof context.componentWillMount || ("function" === typeof context.componentWillMount && context.componentWillMount(), "function" === typeof context.UNSAFE_componentWillMount && context.UNSAFE_componentWillMount()), "function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308)) : ("function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308), workInProgress.memoizedProps = nextProps, workInProgress.memoizedState = oldContext), context.props = nextProps, context.state = oldContext, context.context = contextType, nextProps = oldProps) : ("function" === typeof context.componentDidMount && (workInProgress.flags |= 4194308), nextProps = !1);
		} else {
			context = workInProgress.stateNode;
			cloneUpdateQueue(current, workInProgress);
			contextType = workInProgress.memoizedProps;
			contextType$jscomp$0 = resolveClassComponentProps(Component, contextType);
			context.props = contextType$jscomp$0;
			getDerivedStateFromProps = workInProgress.pendingProps;
			oldState = context.context;
			oldContext = Component.contextType;
			oldProps = emptyContextObject;
			"object" === typeof oldContext && null !== oldContext && (oldProps = readContext(oldContext));
			unresolvedOldProps = Component.getDerivedStateFromProps;
			(oldContext = "function" === typeof unresolvedOldProps || "function" === typeof context.getSnapshotBeforeUpdate) || "function" !== typeof context.UNSAFE_componentWillReceiveProps && "function" !== typeof context.componentWillReceiveProps || (contextType !== getDerivedStateFromProps || oldState !== oldProps) && callComponentWillReceiveProps(workInProgress, context, nextProps, oldProps);
			hasForceUpdate = !1;
			oldState = workInProgress.memoizedState;
			context.state = oldState;
			processUpdateQueue(workInProgress, nextProps, context, renderLanes);
			suspendIfUpdateReadFromEntangledAsyncAction();
			var newState = workInProgress.memoizedState;
			contextType !== getDerivedStateFromProps || oldState !== newState || hasForceUpdate || null !== current && null !== current.dependencies && checkIfContextChanged(current.dependencies) ? ("function" === typeof unresolvedOldProps && (applyDerivedStateFromProps(workInProgress, Component, unresolvedOldProps, nextProps), newState = workInProgress.memoizedState), (contextType$jscomp$0 = hasForceUpdate || checkShouldComponentUpdate(workInProgress, Component, contextType$jscomp$0, nextProps, oldState, newState, oldProps) || null !== current && null !== current.dependencies && checkIfContextChanged(current.dependencies)) ? (oldContext || "function" !== typeof context.UNSAFE_componentWillUpdate && "function" !== typeof context.componentWillUpdate || ("function" === typeof context.componentWillUpdate && context.componentWillUpdate(nextProps, newState, oldProps), "function" === typeof context.UNSAFE_componentWillUpdate && context.UNSAFE_componentWillUpdate(nextProps, newState, oldProps)), "function" === typeof context.componentDidUpdate && (workInProgress.flags |= 4), "function" === typeof context.getSnapshotBeforeUpdate && (workInProgress.flags |= 1024)) : ("function" !== typeof context.componentDidUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 4), "function" !== typeof context.getSnapshotBeforeUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 1024), workInProgress.memoizedProps = nextProps, workInProgress.memoizedState = newState), context.props = nextProps, context.state = newState, context.context = oldProps, nextProps = contextType$jscomp$0) : ("function" !== typeof context.componentDidUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 4), "function" !== typeof context.getSnapshotBeforeUpdate || contextType === current.memoizedProps && oldState === current.memoizedState || (workInProgress.flags |= 1024), nextProps = !1);
		}
		context = nextProps;
		markRef(current, workInProgress);
		nextProps = 0 !== (workInProgress.flags & 128);
		context || nextProps ? (context = workInProgress.stateNode, Component = nextProps && "function" !== typeof Component.getDerivedStateFromError ? null : context.render(), workInProgress.flags |= 1, null !== current && nextProps ? (workInProgress.child = reconcileChildFibers(workInProgress, current.child, null, renderLanes), workInProgress.child = reconcileChildFibers(workInProgress, null, Component, renderLanes)) : reconcileChildren(current, workInProgress, Component, renderLanes), workInProgress.memoizedState = context.state, current = workInProgress.child) : current = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
		return current;
	}
	function mountHostRootWithoutHydrating(current, workInProgress, nextChildren, renderLanes) {
		resetHydrationState();
		workInProgress.flags |= 256;
		reconcileChildren(current, workInProgress, nextChildren, renderLanes);
		return workInProgress.child;
	}
	var SUSPENDED_MARKER = {
		dehydrated: null,
		treeContext: null,
		retryLane: 0,
		hydrationErrors: null
	};
	function mountSuspenseOffscreenState(renderLanes) {
		return {
			baseLanes: renderLanes,
			cachePool: getSuspendedCache()
		};
	}
	function getRemainingWorkInPrimaryTree(current, primaryTreeDidDefer, renderLanes) {
		current = null !== current ? current.childLanes & ~renderLanes : 0;
		primaryTreeDidDefer && (current |= workInProgressDeferredLane);
		return current;
	}
	function updateSuspenseComponent(current, workInProgress, renderLanes) {
		var nextProps = workInProgress.pendingProps, showFallback = !1, didSuspend = 0 !== (workInProgress.flags & 128), JSCompiler_temp;
		(JSCompiler_temp = didSuspend) || (JSCompiler_temp = null !== current && null === current.memoizedState ? !1 : 0 !== (suspenseStackCursor.current & 2));
		JSCompiler_temp && (showFallback = !0, workInProgress.flags &= -129);
		JSCompiler_temp = 0 !== (workInProgress.flags & 32);
		workInProgress.flags &= -33;
		if (null === current) {
			if (isHydrating) {
				showFallback ? pushPrimaryTreeSuspenseHandler(workInProgress) : reuseSuspenseHandlerOnStack();
				(current = nextHydratableInstance) ? (current = canHydrateHydrationBoundary(current, rootOrSingletonContext), current = null !== current && "&" !== current.data ? current : null, null !== current && (workInProgress.memoizedState = {
					dehydrated: current,
					treeContext: null !== treeContextProvider ? {
						id: treeContextId,
						overflow: treeContextOverflow
					} : null,
					retryLane: 536870912,
					hydrationErrors: null
				}, renderLanes = createFiberFromDehydratedFragment(current), renderLanes.return = workInProgress, workInProgress.child = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null)) : current = null;
				if (null === current) throw throwOnHydrationMismatch(workInProgress);
				isSuspenseInstanceFallback(current) ? workInProgress.lanes = 32 : workInProgress.lanes = 536870912;
				return null;
			}
			didSuspend = nextProps.children;
			nextProps = nextProps.fallback;
			if (showFallback) return reuseSuspenseHandlerOnStack(), showFallback = workInProgress.mode, didSuspend = mountWorkInProgressOffscreenFiber({
				mode: "hidden",
				children: didSuspend
			}, showFallback), nextProps = createFiberFromFragment(nextProps, showFallback, renderLanes, null), didSuspend.return = workInProgress, nextProps.return = workInProgress, didSuspend.sibling = nextProps, workInProgress.child = didSuspend, nextProps = workInProgress.child, nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes), nextProps.childLanes = getRemainingWorkInPrimaryTree(current, JSCompiler_temp, renderLanes), workInProgress.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(null, nextProps);
			pushPrimaryTreeSuspenseHandler(workInProgress);
			return mountSuspensePrimaryChildren(workInProgress, didSuspend);
		}
		var prevState = current.memoizedState;
		if (null !== prevState) {
			var dehydrated$96 = prevState.dehydrated;
			if (null !== dehydrated$96) return updateDehydratedSuspenseComponent(current, workInProgress, didSuspend, JSCompiler_temp, nextProps, dehydrated$96, prevState, renderLanes);
		}
		if (showFallback) return reuseSuspenseHandlerOnStack(), showFallback = nextProps.fallback, didSuspend = workInProgress.mode, prevState = current.child, dehydrated$96 = prevState.sibling, nextProps = createWorkInProgress(prevState, {
			mode: "hidden",
			children: nextProps.children
		}), nextProps.subtreeFlags = prevState.subtreeFlags & 0x47f00000, null !== dehydrated$96 ? showFallback = createWorkInProgress(dehydrated$96, showFallback) : (showFallback = createFiberFromFragment(showFallback, didSuspend, renderLanes, null), showFallback.flags |= 2), showFallback.return = workInProgress, nextProps.return = workInProgress, nextProps.sibling = showFallback, workInProgress.child = nextProps, bailoutOffscreenComponent(null, nextProps), nextProps = workInProgress.child, showFallback = current.child.memoizedState, null === showFallback ? showFallback = mountSuspenseOffscreenState(renderLanes) : (didSuspend = showFallback.cachePool, null !== didSuspend ? (prevState = CacheContext._currentValue, didSuspend = didSuspend.parent !== prevState ? {
			parent: prevState,
			pool: prevState
		} : didSuspend) : didSuspend = getSuspendedCache(), showFallback = {
			baseLanes: showFallback.baseLanes | renderLanes,
			cachePool: didSuspend
		}), nextProps.memoizedState = showFallback, nextProps.childLanes = getRemainingWorkInPrimaryTree(current, JSCompiler_temp, renderLanes), workInProgress.memoizedState = SUSPENDED_MARKER, bailoutOffscreenComponent(current.child, nextProps);
		pushPrimaryTreeSuspenseHandler(workInProgress);
		renderLanes = current.child;
		current = renderLanes.sibling;
		renderLanes = createWorkInProgress(renderLanes, {
			mode: "visible",
			children: nextProps.children
		});
		renderLanes.return = workInProgress;
		renderLanes.sibling = null;
		null !== current && (JSCompiler_temp = workInProgress.deletions, null === JSCompiler_temp ? (workInProgress.deletions = [current], workInProgress.flags |= 16) : JSCompiler_temp.push(current));
		workInProgress.child = renderLanes;
		workInProgress.memoizedState = null;
		return renderLanes;
	}
	function mountSuspensePrimaryChildren(workInProgress, primaryChildren) {
		primaryChildren = mountWorkInProgressOffscreenFiber({
			mode: "visible",
			children: primaryChildren
		}, workInProgress.mode);
		primaryChildren.return = workInProgress;
		return workInProgress.child = primaryChildren;
	}
	function mountWorkInProgressOffscreenFiber(offscreenProps, mode) {
		offscreenProps = createFiberImplClass(22, offscreenProps, null, mode);
		offscreenProps.lanes = 0;
		return offscreenProps;
	}
	function retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes) {
		reconcileChildFibers(workInProgress, current.child, null, renderLanes);
		current = mountSuspensePrimaryChildren(workInProgress, workInProgress.pendingProps.children);
		current.flags |= 2;
		workInProgress.memoizedState = null;
		return current;
	}
	function updateDehydratedSuspenseComponent(current, workInProgress, didSuspend, didPrimaryChildrenDefer, nextProps, suspenseInstance, suspenseState, renderLanes) {
		if (didSuspend) {
			if (workInProgress.flags & 256) return pushPrimaryTreeSuspenseHandler(workInProgress), workInProgress.flags &= -257, retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
			if (null !== workInProgress.memoizedState) return reuseSuspenseHandlerOnStack(), workInProgress.child = current.child, workInProgress.flags |= 128, null;
			reuseSuspenseHandlerOnStack();
			suspenseInstance = nextProps.fallback;
			suspenseState = workInProgress.mode;
			nextProps = mountWorkInProgressOffscreenFiber({
				mode: "visible",
				children: nextProps.children
			}, suspenseState);
			suspenseInstance = createFiberFromFragment(suspenseInstance, suspenseState, renderLanes, null);
			suspenseInstance.flags |= 2;
			nextProps.return = workInProgress;
			suspenseInstance.return = workInProgress;
			nextProps.sibling = suspenseInstance;
			workInProgress.child = nextProps;
			reconcileChildFibers(workInProgress, current.child, null, renderLanes);
			nextProps = workInProgress.child;
			nextProps.memoizedState = mountSuspenseOffscreenState(renderLanes);
			nextProps.childLanes = getRemainingWorkInPrimaryTree(current, didPrimaryChildrenDefer, renderLanes);
			workInProgress.memoizedState = SUSPENDED_MARKER;
			return bailoutOffscreenComponent(null, nextProps);
		}
		pushPrimaryTreeSuspenseHandler(workInProgress);
		if (isSuspenseInstanceFallback(suspenseInstance)) {
			didPrimaryChildrenDefer = suspenseInstance.nextSibling && suspenseInstance.nextSibling.dataset;
			if (didPrimaryChildrenDefer) var digest = didPrimaryChildrenDefer.dgst;
			didPrimaryChildrenDefer = digest;
			"" !== didPrimaryChildrenDefer && (nextProps = Error(formatProdErrorMessage(419)), nextProps.stack = "", nextProps.digest = didPrimaryChildrenDefer, queueHydrationError({
				value: nextProps,
				source: null,
				stack: null
			}));
			return retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
		}
		didReceiveUpdate || propagateParentContextChanges(current, workInProgress, renderLanes, !1);
		didPrimaryChildrenDefer = 0 !== (renderLanes & current.childLanes);
		if (didReceiveUpdate || didPrimaryChildrenDefer) {
			if (null !== currentTreeHiddenStackCursor.current) return retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
			didPrimaryChildrenDefer = workInProgressRoot;
			if (null !== didPrimaryChildrenDefer && (nextProps = getBumpedLaneForHydration(didPrimaryChildrenDefer, renderLanes), 0 !== nextProps && nextProps !== suspenseState.retryLane)) throw suspenseState.retryLane = nextProps, enqueueConcurrentRenderForLane(current, nextProps), scheduleUpdateOnFiber(didPrimaryChildrenDefer, current, nextProps), SelectiveHydrationException;
			isSuspenseInstancePending(suspenseInstance) || renderDidSuspendDelayIfPossible();
			return retrySuspenseComponentWithoutHydrating(current, workInProgress, renderLanes);
		}
		if (isSuspenseInstancePending(suspenseInstance)) return workInProgress.flags |= 192, workInProgress.child = current.child, null;
		current = suspenseState.treeContext;
		nextHydratableInstance = getNextHydratable(suspenseInstance.nextSibling);
		hydrationParentFiber = workInProgress;
		isHydrating = !0;
		hydrationErrors = null;
		rootOrSingletonContext = !1;
		null !== current && restoreSuspendedTreeContext(workInProgress, current);
		workInProgress = mountSuspensePrimaryChildren(workInProgress, nextProps.children);
		workInProgress.flags |= 0x8001000;
		return workInProgress;
	}
	function scheduleSuspenseWorkOnFiber(fiber, renderLanes, propagationRoot) {
		fiber.lanes |= renderLanes;
		var alternate = fiber.alternate;
		null !== alternate && (alternate.lanes |= renderLanes);
		scheduleContextWorkOnParentPath(fiber.return, renderLanes, propagationRoot);
	}
	function findLastContentRow(firstChild) {
		for (var lastContentRow = null; null !== firstChild;) {
			var currentRow = firstChild.alternate;
			null !== currentRow && null === findFirstSuspended(currentRow) && (lastContentRow = firstChild);
			firstChild = firstChild.sibling;
		}
		return lastContentRow;
	}
	function initSuspenseListRenderState(workInProgress, isBackwards, tail, lastContentRow, tailMode, treeForkCount) {
		var renderState = workInProgress.memoizedState;
		null === renderState ? workInProgress.memoizedState = {
			isBackwards,
			rendering: null,
			renderingStartTime: 0,
			last: lastContentRow,
			tail,
			tailMode,
			treeForkCount
		} : (renderState.isBackwards = isBackwards, renderState.rendering = null, renderState.renderingStartTime = 0, renderState.last = lastContentRow, renderState.tail = tail, renderState.tailMode = tailMode, renderState.treeForkCount = treeForkCount);
	}
	function reverseChildren(fiber) {
		var row = fiber.child;
		for (fiber.child = null; null !== row;) {
			var nextRow = row.sibling;
			row.sibling = fiber.child;
			fiber.child = row;
			row = nextRow;
		}
	}
	function updateSuspenseListComponent(current, workInProgress, renderLanes) {
		var nextProps = workInProgress.pendingProps, revealOrder = nextProps.revealOrder, tailMode = nextProps.tail;
		nextProps = nextProps.children;
		var suspenseContext = suspenseStackCursor.current;
		if (workInProgress.flags & 128) return pushSuspenseListContext(workInProgress, suspenseContext), null;
		var shouldForceFallback = 0 !== (suspenseContext & 2);
		shouldForceFallback ? (suspenseContext = suspenseContext & 1 | 2, workInProgress.flags |= 128) : suspenseContext &= 1;
		pushSuspenseListContext(workInProgress, suspenseContext);
		"backwards" === revealOrder && null !== current ? (reverseChildren(current), reconcileChildren(current, workInProgress, nextProps, renderLanes), reverseChildren(current)) : reconcileChildren(current, workInProgress, nextProps, renderLanes);
		nextProps = isHydrating ? treeForkCount : 0;
		if (!shouldForceFallback && null !== current && 0 !== (current.flags & 128)) a: for (current = workInProgress.child; null !== current;) {
			if (13 === current.tag) null !== current.memoizedState && scheduleSuspenseWorkOnFiber(current, renderLanes, workInProgress);
			else if (19 === current.tag) scheduleSuspenseWorkOnFiber(current, renderLanes, workInProgress);
			else if (null !== current.child) {
				current.child.return = current;
				current = current.child;
				continue;
			}
			if (current === workInProgress) break a;
			for (; null === current.sibling;) {
				if (null === current.return || current.return === workInProgress) break a;
				current = current.return;
			}
			current.sibling.return = current.return;
			current = current.sibling;
		}
		switch (revealOrder) {
			case "backwards":
				renderLanes = findLastContentRow(workInProgress.child);
				null === renderLanes ? (revealOrder = workInProgress.child, workInProgress.child = null) : (revealOrder = renderLanes.sibling, renderLanes.sibling = null, reverseChildren(workInProgress));
				initSuspenseListRenderState(workInProgress, !0, revealOrder, null, tailMode, nextProps);
				break;
			case "unstable_legacy-backwards":
				renderLanes = null;
				revealOrder = workInProgress.child;
				for (workInProgress.child = null; null !== revealOrder;) {
					current = revealOrder.alternate;
					if (null !== current && null === findFirstSuspended(current)) {
						workInProgress.child = revealOrder;
						break;
					}
					current = revealOrder.sibling;
					revealOrder.sibling = renderLanes;
					renderLanes = revealOrder;
					revealOrder = current;
				}
				initSuspenseListRenderState(workInProgress, !0, renderLanes, null, tailMode, nextProps);
				break;
			case "together":
				initSuspenseListRenderState(workInProgress, !1, null, null, void 0, nextProps);
				break;
			case "independent":
				workInProgress.memoizedState = null;
				break;
			default: renderLanes = findLastContentRow(workInProgress.child), null === renderLanes ? (revealOrder = workInProgress.child, workInProgress.child = null) : (revealOrder = renderLanes.sibling, renderLanes.sibling = null), initSuspenseListRenderState(workInProgress, !1, revealOrder, renderLanes, tailMode, nextProps);
		}
		return workInProgress.child;
	}
	function updateContextProvider(current, workInProgress, renderLanes) {
		var newProps = workInProgress.pendingProps;
		pushProvider(workInProgress, workInProgress.type, newProps.value);
		reconcileChildren(current, workInProgress, newProps.children, renderLanes);
		return workInProgress.child;
	}
	function bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes) {
		null !== current && (workInProgress.dependencies = current.dependencies);
		workInProgressRootSkippedLanes |= workInProgress.lanes;
		if (0 === (renderLanes & workInProgress.childLanes)) if (null !== current) {
			if (propagateParentContextChanges(current, workInProgress, renderLanes, !1), 0 === (renderLanes & workInProgress.childLanes)) return null;
		} else return null;
		if (null !== current && workInProgress.child !== current.child) throw Error(formatProdErrorMessage(153));
		if (null !== workInProgress.child) {
			current = workInProgress.child;
			renderLanes = createWorkInProgress(current, current.pendingProps);
			workInProgress.child = renderLanes;
			for (renderLanes.return = workInProgress; null !== current.sibling;) current = current.sibling, renderLanes = renderLanes.sibling = createWorkInProgress(current, current.pendingProps), renderLanes.return = workInProgress;
			renderLanes.sibling = null;
		}
		return workInProgress.child;
	}
	function checkScheduledUpdateOrContext(current, renderLanes) {
		if (0 !== (current.lanes & renderLanes)) return !0;
		current = current.dependencies;
		return null !== current && checkIfContextChanged(current) ? !0 : !1;
	}
	function attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress, renderLanes) {
		switch (workInProgress.tag) {
			case 3:
				pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
				pushProvider(workInProgress, CacheContext, current.memoizedState.cache);
				resetHydrationState();
				break;
			case 27:
			case 5:
				pushHostContext(workInProgress);
				break;
			case 4:
				pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
				break;
			case 10:
				pushProvider(workInProgress, workInProgress.type, workInProgress.memoizedProps.value);
				break;
			case 31:
				if (null !== workInProgress.memoizedState) return workInProgress.flags |= 128, pushDehydratedActivitySuspenseHandler(workInProgress), null;
				break;
			case 13:
				var state$108 = workInProgress.memoizedState;
				if (null !== state$108) {
					if (null !== state$108.dehydrated) return pushPrimaryTreeSuspenseHandler(workInProgress), workInProgress.flags |= 128, null;
					state$108 = propagateParentContextChanges(current, workInProgress, renderLanes, !1);
					var primaryChildLanes = workInProgress.child.childLanes;
					if (state$108 || 0 !== (renderLanes & primaryChildLanes)) return updateSuspenseComponent(current, workInProgress, renderLanes);
					pushPrimaryTreeSuspenseHandler(workInProgress);
					current = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
					return null !== current ? current.sibling : null;
				}
				pushPrimaryTreeSuspenseHandler(workInProgress);
				break;
			case 19:
				if (workInProgress.flags & 128) return updateSuspenseListComponent(current, workInProgress, renderLanes);
				primaryChildLanes = 0 !== (current.flags & 128);
				state$108 = 0 !== (renderLanes & workInProgress.childLanes);
				state$108 || (propagateParentContextChanges(current, workInProgress, renderLanes, !1), state$108 = 0 !== (renderLanes & workInProgress.childLanes));
				if (primaryChildLanes) {
					if (state$108) return updateSuspenseListComponent(current, workInProgress, renderLanes);
					workInProgress.flags |= 128;
				}
				primaryChildLanes = workInProgress.memoizedState;
				null !== primaryChildLanes && (primaryChildLanes.rendering = null, primaryChildLanes.tail = null, primaryChildLanes.lastEffect = null);
				pushSuspenseListContext(workInProgress, suspenseStackCursor.current);
				if (state$108) break;
				else return null;
			case 22: return workInProgress.lanes = 0, updateOffscreenComponent(current, workInProgress, renderLanes, workInProgress.pendingProps);
			case 24: pushProvider(workInProgress, CacheContext, current.memoizedState.cache);
		}
		return bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
	}
	function beginWork(current, workInProgress, renderLanes) {
		if (null !== current) if (current.memoizedProps !== workInProgress.pendingProps) didReceiveUpdate = !0;
		else {
			if (!checkScheduledUpdateOrContext(current, renderLanes) && 0 === (workInProgress.flags & 128)) return didReceiveUpdate = !1, attemptEarlyBailoutIfNoScheduledUpdate(current, workInProgress, renderLanes);
			didReceiveUpdate = 0 !== (current.flags & 131072) ? !0 : !1;
		}
		else didReceiveUpdate = !1, isHydrating && 0 !== (workInProgress.flags & 1048576) && pushTreeId(workInProgress, treeForkCount, workInProgress.index);
		workInProgress.lanes = 0;
		switch (workInProgress.tag) {
			case 16:
				a: {
					var props = workInProgress.pendingProps;
					current = resolveLazy(workInProgress.elementType);
					workInProgress.type = current;
					if ("function" === typeof current) shouldConstruct(current) ? (props = resolveClassComponentProps(current, props), workInProgress.tag = 1, workInProgress = updateClassComponent(null, workInProgress, current, props, renderLanes)) : (workInProgress.tag = 0, workInProgress = updateFunctionComponent(null, workInProgress, current, props, renderLanes));
					else {
						if (void 0 !== current && null !== current) {
							var $$typeof = current.$$typeof;
							if ($$typeof === REACT_FORWARD_REF_TYPE) {
								workInProgress.tag = 11;
								workInProgress = updateForwardRef(null, workInProgress, current, props, renderLanes);
								break a;
							} else if ($$typeof === REACT_MEMO_TYPE) {
								workInProgress.tag = 14;
								workInProgress = updateMemoComponent(null, workInProgress, current, props, renderLanes);
								break a;
							} else if ($$typeof === REACT_CONTEXT_TYPE) {
								workInProgress.tag = 10;
								workInProgress.type = current;
								workInProgress = updateContextProvider(null, workInProgress, renderLanes);
								break a;
							}
						}
						workInProgress = getComponentNameFromType(current) || current;
						throw Error(formatProdErrorMessage(306, workInProgress, ""));
					}
				}
				return workInProgress;
			case 0: return updateFunctionComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
			case 1: return props = workInProgress.type, $$typeof = resolveClassComponentProps(props, workInProgress.pendingProps), updateClassComponent(current, workInProgress, props, $$typeof, renderLanes);
			case 3:
				a: {
					pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo);
					if (null === current) throw Error(formatProdErrorMessage(387));
					props = workInProgress.pendingProps;
					var prevState = workInProgress.memoizedState;
					$$typeof = prevState.element;
					cloneUpdateQueue(current, workInProgress);
					processUpdateQueue(workInProgress, props, null, renderLanes);
					var nextState = workInProgress.memoizedState;
					props = nextState.cache;
					pushProvider(workInProgress, CacheContext, props);
					props !== prevState.cache && propagateContextChanges(workInProgress, [CacheContext], renderLanes, !0);
					suspendIfUpdateReadFromEntangledAsyncAction();
					props = nextState.element;
					if (prevState.isDehydrated) if (prevState = {
						element: props,
						isDehydrated: !1,
						cache: nextState.cache
					}, workInProgress.updateQueue.baseState = prevState, workInProgress.memoizedState = prevState, workInProgress.flags & 256) {
						workInProgress = mountHostRootWithoutHydrating(current, workInProgress, props, renderLanes);
						break a;
					} else if (props !== $$typeof) {
						$$typeof = createCapturedValueAtFiber(Error(formatProdErrorMessage(424)), workInProgress);
						queueHydrationError($$typeof);
						workInProgress = mountHostRootWithoutHydrating(current, workInProgress, props, renderLanes);
						break a;
					} else {
						current = workInProgress.stateNode.containerInfo;
						switch (current.nodeType) {
							case 9:
								current = current.body;
								break;
							default: current = "HTML" === current.nodeName ? current.ownerDocument.body : current;
						}
						nextHydratableInstance = getNextHydratable(current.firstChild);
						hydrationParentFiber = workInProgress;
						isHydrating = !0;
						hydrationErrors = null;
						rootOrSingletonContext = !0;
						renderLanes = mountChildFibers(workInProgress, null, props, renderLanes);
						for (workInProgress.child = renderLanes; renderLanes;) renderLanes.flags = renderLanes.flags & -3 | 0x8001000, renderLanes = renderLanes.sibling;
					}
					else {
						resetHydrationState();
						if (props === $$typeof) {
							workInProgress = bailoutOnAlreadyFinishedWork(current, workInProgress, renderLanes);
							break a;
						}
						reconcileChildren(current, workInProgress, props, renderLanes);
					}
					workInProgress = workInProgress.child;
				}
				return workInProgress;
			case 26: return markRef(current, workInProgress), null === current ? (renderLanes = getResource(workInProgress.type, null, workInProgress.pendingProps, null)) ? workInProgress.memoizedState = renderLanes : isHydrating || (workInProgress.stateNode = createHoistableInstance(workInProgress.type, workInProgress.pendingProps, rootInstanceStackCursor.current, workInProgress)) : workInProgress.memoizedState = getResource(workInProgress.type, current.memoizedProps, workInProgress.pendingProps, current.memoizedState), null;
			case 27: return pushHostContext(workInProgress), null === current && isHydrating && (props = workInProgress.stateNode = resolveSingletonInstance(workInProgress.type, workInProgress.pendingProps, rootInstanceStackCursor.current), hydrationParentFiber = workInProgress, rootOrSingletonContext = !0, $$typeof = nextHydratableInstance, isSingletonScope(workInProgress.type) ? (previousHydratableOnEnteringScopedSingleton = $$typeof, nextHydratableInstance = getNextHydratable(props.firstChild)) : nextHydratableInstance = $$typeof), reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), markRef(current, workInProgress), null === current && (workInProgress.flags |= 4194304), workInProgress.child;
			case 5:
				if (null === current && isHydrating) {
					if ($$typeof = props = nextHydratableInstance) props = canHydrateInstance(props, workInProgress.type, workInProgress.pendingProps, rootOrSingletonContext), null !== props ? (workInProgress.stateNode = props, hydrationParentFiber = workInProgress, nextHydratableInstance = getNextHydratable(props.firstChild), rootOrSingletonContext = !1, $$typeof = !0) : $$typeof = !1;
					$$typeof || throwOnHydrationMismatch(workInProgress);
				}
				pushHostContext(workInProgress);
				$$typeof = workInProgress.type;
				prevState = workInProgress.pendingProps;
				nextState = null !== current ? current.memoizedProps : null;
				props = prevState.children;
				shouldSetTextContent($$typeof, prevState) ? props = null : null !== nextState && shouldSetTextContent($$typeof, nextState) && (workInProgress.flags |= 32);
				null !== workInProgress.memoizedState && ($$typeof = renderWithHooks(current, workInProgress, TransitionAwareHostComponent, null, null, renderLanes), HostTransitionContext._currentValue = $$typeof);
				markRef(current, workInProgress);
				reconcileChildren(current, workInProgress, props, renderLanes);
				return workInProgress.child;
			case 6:
				if (null === current && isHydrating) {
					if (current = renderLanes = nextHydratableInstance) renderLanes = canHydrateTextInstance(renderLanes, workInProgress.pendingProps, rootOrSingletonContext), null !== renderLanes ? (workInProgress.stateNode = renderLanes, hydrationParentFiber = workInProgress, nextHydratableInstance = null, current = !0) : current = !1;
					current || throwOnHydrationMismatch(workInProgress);
				}
				return null;
			case 13: return updateSuspenseComponent(current, workInProgress, renderLanes);
			case 4: return pushHostContainer(workInProgress, workInProgress.stateNode.containerInfo), props = workInProgress.pendingProps, null === current ? workInProgress.child = reconcileChildFibers(workInProgress, null, props, renderLanes) : reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
			case 11: return updateForwardRef(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
			case 7: return props = workInProgress.pendingProps, markRef(current, workInProgress), reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
			case 8: return reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
			case 12: return reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
			case 10: return updateContextProvider(current, workInProgress, renderLanes);
			case 9: return $$typeof = workInProgress.type._context, props = workInProgress.pendingProps.children, prepareToReadContext(workInProgress), $$typeof = readContext($$typeof), props = props($$typeof), workInProgress.flags |= 1, reconcileChildren(current, workInProgress, props, renderLanes), workInProgress.child;
			case 14: return updateMemoComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
			case 15: return updateSimpleMemoComponent(current, workInProgress, workInProgress.type, workInProgress.pendingProps, renderLanes);
			case 19: return updateSuspenseListComponent(current, workInProgress, renderLanes);
			case 31: return updateActivityComponent(current, workInProgress, renderLanes);
			case 22: return updateOffscreenComponent(current, workInProgress, renderLanes, workInProgress.pendingProps);
			case 24: return prepareToReadContext(workInProgress), props = readContext(CacheContext), null === current ? ($$typeof = peekCacheFromPool(), null === $$typeof && ($$typeof = workInProgressRoot, prevState = createCache(), $$typeof.pooledCache = prevState, prevState.refCount++, null !== prevState && ($$typeof.pooledCacheLanes |= renderLanes), $$typeof = prevState), workInProgress.memoizedState = {
				parent: props,
				cache: $$typeof
			}, initializeUpdateQueue(workInProgress), pushProvider(workInProgress, CacheContext, $$typeof)) : (0 !== (current.lanes & renderLanes) && (cloneUpdateQueue(current, workInProgress), processUpdateQueue(workInProgress, null, null, renderLanes), suspendIfUpdateReadFromEntangledAsyncAction()), $$typeof = current.memoizedState, prevState = workInProgress.memoizedState, $$typeof.parent !== props ? ($$typeof = {
				parent: props,
				cache: props
			}, workInProgress.memoizedState = $$typeof, 0 === workInProgress.lanes && (workInProgress.memoizedState = workInProgress.updateQueue.baseState = $$typeof), pushProvider(workInProgress, CacheContext, props)) : (props = prevState.cache, pushProvider(workInProgress, CacheContext, props), props !== $$typeof.cache && propagateContextChanges(workInProgress, [CacheContext], renderLanes, !0))), reconcileChildren(current, workInProgress, workInProgress.pendingProps.children, renderLanes), workInProgress.child;
			case 30: return null === workInProgress.stateNode && (workInProgress.stateNode = {
				autoName: null,
				paired: null,
				clones: null,
				ref: null
			}), props = workInProgress.pendingProps, null != props.name && "auto" !== props.name ? workInProgress.flags |= null === current ? 18882560 : 18874368 : isHydrating && pushMaterializedTreeId(workInProgress), null !== current && current.memoizedProps.name !== props.name ? workInProgress.flags |= 4194816 : markRef(current, workInProgress), reconcileChildren(current, workInProgress, props.children, renderLanes), workInProgress.child;
			case 29: throw workInProgress.pendingProps;
		}
		throw Error(formatProdErrorMessage(156, workInProgress.tag));
	}
	function markUpdate(workInProgress) {
		workInProgress.flags |= 4;
	}
	function preloadInstanceAndSuspendIfNeeded(workInProgress, type, oldProps, newProps, renderLanes) {
		var JSCompiler_temp;
		if (JSCompiler_temp = 0 !== (workInProgress.mode & 32)) JSCompiler_temp = null === oldProps ? maySuspendCommit(type, newProps) : maySuspendCommit(type, newProps) && (newProps.src !== oldProps.src || newProps.srcSet !== oldProps.srcSet);
		if (JSCompiler_temp) {
			if (workInProgress.flags |= 16777216, (renderLanes & 335544128) === renderLanes) if (workInProgress.stateNode.complete) workInProgress.flags |= 8192;
			else if (shouldRemainOnPreviousScreen()) workInProgress.flags |= 8192;
			else throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
		} else workInProgress.flags &= -16777217;
	}
	function preloadResourceAndSuspendIfNeeded(workInProgress, resource) {
		if ("stylesheet" !== resource.type || 0 !== (resource.state.loading & 4)) workInProgress.flags &= -16777217;
		else if (workInProgress.flags |= 16777216, !preloadResource(resource)) if (shouldRemainOnPreviousScreen()) workInProgress.flags |= 8192;
		else throw suspendedThenable = noopSuspenseyCommitThenable, SuspenseyCommitException;
	}
	function scheduleRetryEffect(workInProgress, retryQueue) {
		null !== retryQueue && (workInProgress.flags |= 4);
		workInProgress.flags & 16384 && (retryQueue = 22 !== workInProgress.tag ? claimNextRetryLane() : 536870912, workInProgress.lanes |= retryQueue, workInProgressSuspendedRetryLanes |= retryQueue);
	}
	function cutOffTailIfNeeded(renderState, hasRenderedATailFallback) {
		if (!isHydrating) switch (renderState.tailMode) {
			case "visible": break;
			case "collapsed":
				for (var tailNode = renderState.tail, lastTailNode = null; null !== tailNode;) null !== tailNode.alternate && (lastTailNode = tailNode), tailNode = tailNode.sibling;
				null === lastTailNode ? hasRenderedATailFallback || null === renderState.tail ? renderState.tail = null : renderState.tail.sibling = null : lastTailNode.sibling = null;
				break;
			default:
				hasRenderedATailFallback = renderState.tail;
				for (tailNode = null; null !== hasRenderedATailFallback;) null !== hasRenderedATailFallback.alternate && (tailNode = hasRenderedATailFallback), hasRenderedATailFallback = hasRenderedATailFallback.sibling;
				null === tailNode ? renderState.tail = null : tailNode.sibling = null;
		}
	}
	function bubbleProperties(completedWork) {
		var didBailout = null !== completedWork.alternate && completedWork.alternate.child === completedWork.child, newChildLanes = 0, subtreeFlags = 0;
		if (didBailout) for (var child$113 = completedWork.child; null !== child$113;) newChildLanes |= child$113.lanes | child$113.childLanes, subtreeFlags |= child$113.subtreeFlags & 0x47f00000, subtreeFlags |= child$113.flags & 0x47f00000, child$113.return = completedWork, child$113 = child$113.sibling;
		else for (child$113 = completedWork.child; null !== child$113;) newChildLanes |= child$113.lanes | child$113.childLanes, subtreeFlags |= child$113.subtreeFlags, subtreeFlags |= child$113.flags, child$113.return = completedWork, child$113 = child$113.sibling;
		completedWork.subtreeFlags |= subtreeFlags;
		completedWork.childLanes = newChildLanes;
		return didBailout;
	}
	function completeWork(current, workInProgress, renderLanes) {
		var newProps = workInProgress.pendingProps;
		popTreeContext(workInProgress);
		switch (workInProgress.tag) {
			case 16:
			case 15:
			case 0:
			case 11:
			case 7:
			case 8:
			case 12:
			case 9:
			case 14: return bubbleProperties(workInProgress), null;
			case 1: return bubbleProperties(workInProgress), null;
			case 3:
				renderLanes = workInProgress.stateNode;
				newProps = null;
				null !== current && (newProps = current.memoizedState.cache);
				workInProgress.memoizedState.cache !== newProps && (workInProgress.flags |= 2048);
				popProvider(CacheContext);
				popHostContainer();
				renderLanes.pendingContext && (renderLanes.context = renderLanes.pendingContext, renderLanes.pendingContext = null);
				if (null === current || null === current.child) popHydrationState(workInProgress) ? markUpdate(workInProgress) : null === current || current.memoizedState.isDehydrated && 0 === (workInProgress.flags & 256) || (workInProgress.flags |= 1024, upgradeHydrationErrorsToRecoverable());
				bubbleProperties(workInProgress);
				return null;
			case 26:
				var type = workInProgress.type, nextResource = workInProgress.memoizedState;
				null === current ? (markUpdate(workInProgress), null !== nextResource ? (bubbleProperties(workInProgress), preloadResourceAndSuspendIfNeeded(workInProgress, nextResource)) : (bubbleProperties(workInProgress), preloadInstanceAndSuspendIfNeeded(workInProgress, type, null, newProps, renderLanes))) : nextResource ? nextResource !== current.memoizedState ? (markUpdate(workInProgress), bubbleProperties(workInProgress), preloadResourceAndSuspendIfNeeded(workInProgress, nextResource)) : (bubbleProperties(workInProgress), workInProgress.flags &= -16777217) : (current = current.memoizedProps, current !== newProps && markUpdate(workInProgress), bubbleProperties(workInProgress), preloadInstanceAndSuspendIfNeeded(workInProgress, type, current, newProps, renderLanes));
				return null;
			case 27:
				popHostContext(workInProgress);
				renderLanes = rootInstanceStackCursor.current;
				type = workInProgress.type;
				if (null !== current && null != workInProgress.stateNode) current.memoizedProps !== newProps && markUpdate(workInProgress);
				else {
					if (!newProps) {
						if (null === workInProgress.stateNode) throw Error(formatProdErrorMessage(166));
						bubbleProperties(workInProgress);
						workInProgress.subtreeFlags &= -33554433;
						return null;
					}
					current = contextStackCursor.current;
					popHydrationState(workInProgress) ? prepareToHydrateHostInstance(workInProgress, current) : (current = resolveSingletonInstance(type, newProps, renderLanes), workInProgress.stateNode = current, markUpdate(workInProgress));
				}
				bubbleProperties(workInProgress);
				workInProgress.subtreeFlags &= -33554433;
				return null;
			case 5:
				popHostContext(workInProgress);
				type = workInProgress.type;
				if (null !== current && null != workInProgress.stateNode) current.memoizedProps !== newProps && markUpdate(workInProgress);
				else {
					if (!newProps) {
						if (null === workInProgress.stateNode) throw Error(formatProdErrorMessage(166));
						bubbleProperties(workInProgress);
						workInProgress.subtreeFlags &= -33554433;
						return null;
					}
					nextResource = contextStackCursor.current;
					if (popHydrationState(workInProgress)) prepareToHydrateHostInstance(workInProgress, nextResource);
					else {
						var ownerDocument = getOwnerDocumentFromRootContainer(rootInstanceStackCursor.current);
						switch (nextResource) {
							case 1:
								nextResource = ownerDocument.createElementNS("http://www.w3.org/2000/svg", type);
								break;
							case 2:
								nextResource = ownerDocument.createElementNS("http://www.w3.org/1998/Math/MathML", type);
								break;
							default: switch (type) {
								case "svg":
									nextResource = ownerDocument.createElementNS("http://www.w3.org/2000/svg", type);
									break;
								case "math":
									nextResource = ownerDocument.createElementNS("http://www.w3.org/1998/Math/MathML", type);
									break;
								case "script":
									nextResource = ownerDocument.createElement("div");
									nextResource.innerHTML = "<script><\/script>";
									nextResource = nextResource.removeChild(nextResource.firstChild);
									break;
								case "select":
									nextResource = "string" === typeof newProps.is ? ownerDocument.createElement("select", { is: newProps.is }) : ownerDocument.createElement("select");
									newProps.multiple ? nextResource.multiple = !0 : newProps.size && (nextResource.size = newProps.size);
									break;
								default: nextResource = "string" === typeof newProps.is ? ownerDocument.createElement(type, { is: newProps.is }) : ownerDocument.createElement(type);
							}
						}
						nextResource[internalInstanceKey] = workInProgress;
						nextResource[internalPropsKey] = newProps;
						a: for (ownerDocument = workInProgress.child; null !== ownerDocument;) {
							if (5 === ownerDocument.tag || 6 === ownerDocument.tag) nextResource.appendChild(ownerDocument.stateNode);
							else if (4 !== ownerDocument.tag && 27 !== ownerDocument.tag && null !== ownerDocument.child) {
								ownerDocument.child.return = ownerDocument;
								ownerDocument = ownerDocument.child;
								continue;
							}
							if (ownerDocument === workInProgress) break a;
							for (; null === ownerDocument.sibling;) {
								if (null === ownerDocument.return || ownerDocument.return === workInProgress) break a;
								ownerDocument = ownerDocument.return;
							}
							ownerDocument.sibling.return = ownerDocument.return;
							ownerDocument = ownerDocument.sibling;
						}
						workInProgress.stateNode = nextResource;
						a: switch (setInitialProperties(nextResource, type, newProps), type) {
							case "button":
							case "input":
							case "select":
							case "textarea":
								newProps = !!newProps.autoFocus;
								break a;
							case "img":
								newProps = !0;
								break a;
							default: newProps = !1;
						}
						newProps && markUpdate(workInProgress);
					}
				}
				bubbleProperties(workInProgress);
				workInProgress.subtreeFlags &= -33554433;
				preloadInstanceAndSuspendIfNeeded(workInProgress, workInProgress.type, null === current ? null : current.memoizedProps, workInProgress.pendingProps, renderLanes);
				return null;
			case 6:
				if (current && null != workInProgress.stateNode) current.memoizedProps !== newProps && markUpdate(workInProgress);
				else {
					if ("string" !== typeof newProps && null === workInProgress.stateNode) throw Error(formatProdErrorMessage(166));
					current = rootInstanceStackCursor.current;
					if (popHydrationState(workInProgress)) {
						current = workInProgress.stateNode;
						renderLanes = workInProgress.memoizedProps;
						newProps = null;
						type = hydrationParentFiber;
						if (null !== type) switch (type.tag) {
							case 27:
							case 5: newProps = type.memoizedProps;
						}
						current[internalInstanceKey] = workInProgress;
						current = current.nodeValue === renderLanes || null !== newProps && !0 === newProps.suppressHydrationWarning || checkForUnmatchedText(current.nodeValue, renderLanes) ? !0 : !1;
						current || throwOnHydrationMismatch(workInProgress, !0);
					} else current = getOwnerDocumentFromRootContainer(current).createTextNode(newProps), current[internalInstanceKey] = workInProgress, workInProgress.stateNode = current;
				}
				bubbleProperties(workInProgress);
				return null;
			case 31:
				renderLanes = workInProgress.memoizedState;
				if (null === current || null !== current.memoizedState) {
					newProps = popHydrationState(workInProgress);
					if (null !== renderLanes) {
						if (null === current) {
							if (!newProps) throw Error(formatProdErrorMessage(318));
							current = workInProgress.memoizedState;
							current = null !== current ? current.dehydrated : null;
							if (!current) throw Error(formatProdErrorMessage(557));
							current[internalInstanceKey] = workInProgress;
						} else resetHydrationState(), 0 === (workInProgress.flags & 128) && (workInProgress.memoizedState = null), workInProgress.flags |= 4;
						bubbleProperties(workInProgress);
						current = !1;
					} else renderLanes = upgradeHydrationErrorsToRecoverable(), null !== current && null !== current.memoizedState && (current.memoizedState.hydrationErrors = renderLanes), current = !0;
					if (!current) {
						if (workInProgress.flags & 256) return popSuspenseHandler(workInProgress), workInProgress;
						popSuspenseHandler(workInProgress);
						return null;
					}
					if (0 !== (workInProgress.flags & 128)) throw Error(formatProdErrorMessage(558));
				}
				bubbleProperties(workInProgress);
				return null;
			case 13:
				newProps = workInProgress.memoizedState;
				if (null === current || null !== current.memoizedState && null !== current.memoizedState.dehydrated) {
					type = popHydrationState(workInProgress);
					if (null !== newProps && null !== newProps.dehydrated) {
						if (null === current) {
							if (!type) throw Error(formatProdErrorMessage(318));
							type = workInProgress.memoizedState;
							type = null !== type ? type.dehydrated : null;
							if (!type) throw Error(formatProdErrorMessage(317));
							type[internalInstanceKey] = workInProgress;
						} else resetHydrationState(), 0 === (workInProgress.flags & 128) && (workInProgress.memoizedState = null), workInProgress.flags |= 4;
						bubbleProperties(workInProgress);
						type = !1;
					} else type = upgradeHydrationErrorsToRecoverable(), null !== current && null !== current.memoizedState && (current.memoizedState.hydrationErrors = type), type = !0;
					if (!type) {
						if (workInProgress.flags & 256) return popSuspenseHandler(workInProgress), workInProgress;
						popSuspenseHandler(workInProgress);
						return null;
					}
				}
				popSuspenseHandler(workInProgress);
				if (0 !== (workInProgress.flags & 128)) return workInProgress.lanes = renderLanes, workInProgress;
				renderLanes = null !== newProps;
				current = null !== current && null !== current.memoizedState;
				renderLanes && (newProps = workInProgress.child, type = null, null !== newProps.alternate && null !== newProps.alternate.memoizedState && null !== newProps.alternate.memoizedState.cachePool && (type = newProps.alternate.memoizedState.cachePool.pool), nextResource = null, null !== newProps.memoizedState && null !== newProps.memoizedState.cachePool && (nextResource = newProps.memoizedState.cachePool.pool), nextResource !== type && (newProps.flags |= 2048));
				renderLanes !== current && renderLanes && (workInProgress.child.flags |= 8192);
				scheduleRetryEffect(workInProgress, workInProgress.updateQueue);
				bubbleProperties(workInProgress);
				return null;
			case 4: return popHostContainer(), null === current && listenToAllSupportedEvents(workInProgress.stateNode.containerInfo), workInProgress.flags |= 67108864, bubbleProperties(workInProgress), null;
			case 10: return popProvider(workInProgress.type), bubbleProperties(workInProgress), null;
			case 19:
				popSuspenseListContext(workInProgress);
				newProps = workInProgress.memoizedState;
				if (null === newProps) return bubbleProperties(workInProgress), null;
				type = 0 !== (workInProgress.flags & 128);
				nextResource = newProps.rendering;
				if (null === nextResource) if (type) cutOffTailIfNeeded(newProps, !1);
				else {
					if (0 !== workInProgressRootExitStatus || null !== current && 0 !== (current.flags & 128)) for (current = workInProgress.child; null !== current;) {
						nextResource = findFirstSuspended(current);
						if (null !== nextResource) {
							workInProgress.flags |= 128;
							cutOffTailIfNeeded(newProps, !1);
							current = nextResource.updateQueue;
							workInProgress.updateQueue = current;
							scheduleRetryEffect(workInProgress, current);
							workInProgress.subtreeFlags = 0;
							current = renderLanes;
							for (renderLanes = workInProgress.child; null !== renderLanes;) resetWorkInProgress(renderLanes, current), renderLanes = renderLanes.sibling;
							pushSuspenseListContext(workInProgress, suspenseStackCursor.current & 1 | 2);
							isHydrating && pushTreeFork(workInProgress, newProps.treeForkCount);
							return workInProgress.child;
						}
						current = current.sibling;
					}
					null !== newProps.tail && now() > workInProgressRootRenderTargetTime && (workInProgress.flags |= 128, type = !0, cutOffTailIfNeeded(newProps, !1), workInProgress.lanes = 4194304);
				}
				else {
					if (!type) if (current = findFirstSuspended(nextResource), null !== current) {
						if (workInProgress.flags |= 128, type = !0, current = current.updateQueue, workInProgress.updateQueue = current, scheduleRetryEffect(workInProgress, current), cutOffTailIfNeeded(newProps, !0), null === newProps.tail && "collapsed" !== newProps.tailMode && "visible" !== newProps.tailMode && !nextResource.alternate && !isHydrating) return bubbleProperties(workInProgress), null;
					} else 2 * now() - newProps.renderingStartTime > workInProgressRootRenderTargetTime && 536870912 !== renderLanes && (workInProgress.flags |= 128, type = !0, cutOffTailIfNeeded(newProps, !1), workInProgress.lanes = 4194304);
					newProps.isBackwards ? (nextResource.sibling = workInProgress.child, workInProgress.child = nextResource) : (current = newProps.last, null !== current ? current.sibling = nextResource : workInProgress.child = nextResource, newProps.last = nextResource);
				}
				if (null !== newProps.tail) {
					current = newProps.tail;
					a: {
						for (renderLanes = current; null !== renderLanes;) {
							if (null !== renderLanes.alternate) {
								renderLanes = !1;
								break a;
							}
							renderLanes = renderLanes.sibling;
						}
						renderLanes = !0;
					}
					newProps.rendering = current;
					newProps.tail = current.sibling;
					newProps.renderingStartTime = now();
					current.sibling = null;
					nextResource = suspenseStackCursor.current;
					nextResource = type ? nextResource & 1 | 2 : nextResource & 1;
					"visible" === newProps.tailMode || "collapsed" === newProps.tailMode || !renderLanes || isHydrating ? pushSuspenseListContext(workInProgress, nextResource) : (renderLanes = nextResource, push(suspenseHandlerStackCursor, workInProgress), push(suspenseStackCursor, renderLanes), null === shellBoundary && (shellBoundary = workInProgress));
					isHydrating && pushTreeFork(workInProgress, newProps.treeForkCount);
					return current;
				}
				bubbleProperties(workInProgress);
				return null;
			case 22:
			case 23: return popSuspenseHandler(workInProgress), popHiddenContext(), newProps = null !== workInProgress.memoizedState, null !== current ? null !== current.memoizedState !== newProps && (workInProgress.flags |= 8192) : newProps && (workInProgress.flags |= 8192), newProps ? 0 !== (renderLanes & 536870912) && 0 === (workInProgress.flags & 128) && (bubbleProperties(workInProgress), workInProgress.subtreeFlags & 6 && (workInProgress.flags |= 8192)) : bubbleProperties(workInProgress), renderLanes = workInProgress.updateQueue, null !== renderLanes && scheduleRetryEffect(workInProgress, renderLanes.retryQueue), renderLanes = null, null !== current && null !== current.memoizedState && null !== current.memoizedState.cachePool && (renderLanes = current.memoizedState.cachePool.pool), newProps = null, null !== workInProgress.memoizedState && null !== workInProgress.memoizedState.cachePool && (newProps = workInProgress.memoizedState.cachePool.pool), newProps !== renderLanes && (workInProgress.flags |= 2048), null !== current && pop(resumedCache), null;
			case 24: return renderLanes = null, null !== current && (renderLanes = current.memoizedState.cache), workInProgress.memoizedState.cache !== renderLanes && (workInProgress.flags |= 2048), popProvider(CacheContext), bubbleProperties(workInProgress), null;
			case 25: return null;
			case 30: return workInProgress.flags |= 33554432, bubbleProperties(workInProgress), null;
		}
		throw Error(formatProdErrorMessage(156, workInProgress.tag));
	}
	function unwindWork(current, workInProgress) {
		popTreeContext(workInProgress);
		switch (workInProgress.tag) {
			case 1: return current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 3: return popProvider(CacheContext), popHostContainer(), current = workInProgress.flags, 0 !== (current & 65536) && 0 === (current & 128) ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 26:
			case 27:
			case 5: return popHostContext(workInProgress), null;
			case 31:
				if (null !== workInProgress.memoizedState) {
					popSuspenseHandler(workInProgress);
					if (null === workInProgress.alternate) throw Error(formatProdErrorMessage(340));
					resetHydrationState();
				}
				current = workInProgress.flags;
				return current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 13:
				popSuspenseHandler(workInProgress);
				current = workInProgress.memoizedState;
				if (null !== current && null !== current.dehydrated) {
					if (null === workInProgress.alternate) throw Error(formatProdErrorMessage(340));
					resetHydrationState();
				}
				current = workInProgress.flags;
				return current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 19: return popSuspenseListContext(workInProgress), current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, current = workInProgress.memoizedState, null !== current && (current.rendering = null, current.tail = null), workInProgress.flags |= 4, workInProgress) : null;
			case 4: return popHostContainer(), null;
			case 10: return popProvider(workInProgress.type), null;
			case 22:
			case 23: return popSuspenseHandler(workInProgress), popHiddenContext(), null !== current && pop(resumedCache), current = workInProgress.flags, current & 65536 ? (workInProgress.flags = current & -65537 | 128, workInProgress) : null;
			case 24: return popProvider(CacheContext), null;
			case 25: return null;
			default: return null;
		}
	}
	function unwindInterruptedWork(current, interruptedWork) {
		popTreeContext(interruptedWork);
		switch (interruptedWork.tag) {
			case 3:
				popProvider(CacheContext);
				popHostContainer();
				break;
			case 26:
			case 27:
			case 5:
				popHostContext(interruptedWork);
				break;
			case 4:
				popHostContainer();
				break;
			case 31:
				null !== interruptedWork.memoizedState && popSuspenseHandler(interruptedWork);
				break;
			case 13:
				popSuspenseHandler(interruptedWork);
				break;
			case 19:
				popSuspenseListContext(interruptedWork);
				break;
			case 10:
				popProvider(interruptedWork.type);
				break;
			case 22:
			case 23:
				popSuspenseHandler(interruptedWork);
				popHiddenContext();
				null !== current && pop(resumedCache);
				break;
			case 24: popProvider(CacheContext);
		}
	}
	function commitHookEffectListMount(flags, finishedWork) {
		try {
			var updateQueue = finishedWork.updateQueue, lastEffect = null !== updateQueue ? updateQueue.lastEffect : null;
			if (null !== lastEffect) {
				var firstEffect = lastEffect.next;
				updateQueue = firstEffect;
				do {
					if ((updateQueue.tag & flags) === flags) {
						lastEffect = void 0;
						var create = updateQueue.create, inst = updateQueue.inst;
						lastEffect = create();
						inst.destroy = lastEffect;
					}
					updateQueue = updateQueue.next;
				} while (updateQueue !== firstEffect);
			}
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function commitHookEffectListUnmount(flags, finishedWork, nearestMountedAncestor$jscomp$0) {
		try {
			var updateQueue = finishedWork.updateQueue, lastEffect = null !== updateQueue ? updateQueue.lastEffect : null;
			if (null !== lastEffect) {
				var firstEffect = lastEffect.next;
				updateQueue = firstEffect;
				do {
					if ((updateQueue.tag & flags) === flags) {
						var inst = updateQueue.inst, destroy = inst.destroy;
						if (void 0 !== destroy) {
							inst.destroy = void 0;
							lastEffect = finishedWork;
							var nearestMountedAncestor = nearestMountedAncestor$jscomp$0, destroy_ = destroy;
							try {
								destroy_();
							} catch (error) {
								captureCommitPhaseError(lastEffect, nearestMountedAncestor, error);
							}
						}
					}
					updateQueue = updateQueue.next;
				} while (updateQueue !== firstEffect);
			}
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function commitClassCallbacks(finishedWork) {
		var updateQueue = finishedWork.updateQueue;
		if (null !== updateQueue) {
			var instance = finishedWork.stateNode;
			try {
				commitCallbacks(updateQueue, instance);
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
	}
	function safelyCallComponentWillUnmount(current, nearestMountedAncestor, instance) {
		instance.props = resolveClassComponentProps(current.type, current.memoizedProps);
		instance.state = current.memoizedState;
		try {
			instance.componentWillUnmount();
		} catch (error) {
			captureCommitPhaseError(current, nearestMountedAncestor, error);
		}
	}
	function safelyAttachRef(current, nearestMountedAncestor) {
		try {
			var ref = current.ref;
			if (null !== ref) {
				switch (current.tag) {
					case 26:
					case 27:
					case 5:
						var instanceToUse = current.stateNode;
						break;
					case 30:
						var instance = current.stateNode, name = getViewTransitionName(current.memoizedProps, instance);
						if (null === instance.ref || instance.ref.name !== name) instance.ref = createViewTransitionInstance(name);
						instanceToUse = instance.ref;
						break;
					case 7:
						if (null === current.stateNode) {
							var fragmentInstance = new FragmentInstance(current);
							traverseVisibleInstancesAndTextInstances(current.child, !1, addFragmentHandleToFiber, fragmentInstance, void 0, void 0);
							current.stateNode = fragmentInstance;
						}
						instanceToUse = current.stateNode;
						break;
					default: instanceToUse = current.stateNode;
				}
				"function" === typeof ref ? current.refCleanup = ref(instanceToUse) : ref.current = instanceToUse;
			}
		} catch (error) {
			captureCommitPhaseError(current, nearestMountedAncestor, error);
		}
	}
	function safelyDetachRef(current, nearestMountedAncestor) {
		var ref = current.ref, refCleanup = current.refCleanup;
		if (null !== ref) if ("function" === typeof refCleanup) try {
			refCleanup();
		} catch (error) {
			captureCommitPhaseError(current, nearestMountedAncestor, error);
		} finally {
			current.refCleanup = null, current = current.alternate, null != current && (current.refCleanup = null);
		}
		else if ("function" === typeof ref) try {
			ref(null);
		} catch (error$148) {
			captureCommitPhaseError(current, nearestMountedAncestor, error$148);
		}
		else ref.current = null;
	}
	function commitNewChildToFragmentInstances(fiber, parentFragmentInstances) {
		if ((5 === fiber.tag || 27 === fiber.tag || 6 === fiber.tag) && null === fiber.alternate && null !== parentFragmentInstances) for (var i = 0; i < parentFragmentInstances.length; i++) commitNewChildToFragmentInstance(fiber.stateNode, parentFragmentInstances[i]);
	}
	function commitFragmentInstanceInsertionEffects(fiber) {
		for (var parent = fiber.return; null !== parent;) {
			isFragmentInstanceParent(parent) && commitNewChildToFragmentInstance(fiber.stateNode, parent.stateNode);
			if (isFragmentInstanceHostBoundary(parent)) break;
			parent = parent.return;
		}
	}
	function commitFragmentInstanceDeletionEffects(fiber) {
		for (var parent = fiber.return; null !== parent;) {
			isFragmentInstanceParent(parent) && deleteChildFromFragmentInstance(fiber.stateNode, parent.stateNode);
			if (isFragmentInstanceHostBoundary(parent)) break;
			parent = parent.return;
		}
	}
	function isFragmentInstanceHostBoundary(fiber) {
		return 5 === fiber.tag || 3 === fiber.tag || 27 === fiber.tag;
	}
	function isFragmentInstanceParent(fiber) {
		return fiber && 7 === fiber.tag && null !== fiber.stateNode;
	}
	function commitHostMount(finishedWork) {
		var type = finishedWork.type, props = finishedWork.memoizedProps, instance = finishedWork.stateNode;
		try {
			a: switch (type) {
				case "button":
				case "input":
				case "select":
				case "textarea":
					props.autoFocus && instance.focus();
					break a;
				case "img": props.src ? instance.src = props.src : props.srcSet && (instance.srcset = props.srcSet);
			}
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function commitHostUpdate(finishedWork, newProps, oldProps) {
		try {
			var domElement = finishedWork.stateNode;
			updateProperties(domElement, finishedWork.type, oldProps, newProps);
			domElement[internalPropsKey] = newProps;
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function isHostParent(fiber) {
		return 5 === fiber.tag || 3 === fiber.tag || 26 === fiber.tag || 27 === fiber.tag && isSingletonScope(fiber.type) || 4 === fiber.tag;
	}
	function getHostSibling(fiber) {
		a: for (;;) {
			for (; null === fiber.sibling;) {
				if (null === fiber.return || isHostParent(fiber.return)) return null;
				fiber = fiber.return;
			}
			fiber.sibling.return = fiber.return;
			for (fiber = fiber.sibling; 5 !== fiber.tag && 6 !== fiber.tag && 18 !== fiber.tag;) {
				if (27 === fiber.tag && isSingletonScope(fiber.type)) continue a;
				if (fiber.flags & 2) continue a;
				if (null === fiber.child || 4 === fiber.tag) continue a;
				else fiber.child.return = fiber, fiber = fiber.child;
			}
			if (!(fiber.flags & 2)) return fiber.stateNode;
		}
	}
	function insertOrAppendPlacementNodeIntoContainer(node, before, parent, parentFragmentInstances) {
		var tag = node.tag;
		if (5 === tag || 6 === tag) tag = node.stateNode, before ? (9 === parent.nodeType ? parent.body : "HTML" === parent.nodeName ? parent.ownerDocument.body : parent).insertBefore(tag, before) : (before = 9 === parent.nodeType ? parent.body : "HTML" === parent.nodeName ? parent.ownerDocument.body : parent, before.appendChild(tag), parent = parent._reactRootContainer, null !== parent && void 0 !== parent || null !== before.onclick || (before.onclick = noop$1)), commitNewChildToFragmentInstances(node, parentFragmentInstances), viewTransitionMutationContext = !0;
		else if (4 !== tag && (27 === tag && (commitNewChildToFragmentInstances(node, parentFragmentInstances), parentFragmentInstances = null, isSingletonScope(node.type) && (parent = node.stateNode, before = null)), node = node.child, null !== node)) for (insertOrAppendPlacementNodeIntoContainer(node, before, parent, parentFragmentInstances), node = node.sibling; null !== node;) insertOrAppendPlacementNodeIntoContainer(node, before, parent, parentFragmentInstances), node = node.sibling;
	}
	function insertOrAppendPlacementNode(node, before, parent, parentFragmentInstances) {
		var tag = node.tag;
		if (5 === tag || 6 === tag) tag = node.stateNode, before ? parent.insertBefore(tag, before) : parent.appendChild(tag), commitNewChildToFragmentInstances(node, parentFragmentInstances), viewTransitionMutationContext = !0;
		else if (4 !== tag && (27 === tag && (commitNewChildToFragmentInstances(node, parentFragmentInstances), parentFragmentInstances = null, isSingletonScope(node.type) && (parent = node.stateNode)), node = node.child, null !== node)) for (insertOrAppendPlacementNode(node, before, parent, parentFragmentInstances), node = node.sibling; null !== node;) insertOrAppendPlacementNode(node, before, parent, parentFragmentInstances), node = node.sibling;
	}
	function commitHostSingletonAcquisition(finishedWork) {
		var singleton = finishedWork.stateNode, props = finishedWork.memoizedProps;
		try {
			for (var type = finishedWork.type, attributes = singleton.attributes; attributes.length;) singleton.removeAttributeNode(attributes[0]);
			setInitialProperties(singleton, type, props);
			singleton[internalInstanceKey] = finishedWork;
			singleton[internalPropsKey] = props;
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	var shouldStartViewTransition = !1;
	var appearingViewTransitions = null;
	function trackEnterViewTransitions(placement) {
		if (30 === placement.tag || 0 !== (placement.subtreeFlags & 33554432)) shouldStartViewTransition = !0;
	}
	var viewTransitionCancelableChildren = null;
	function pushViewTransitionCancelableScope() {
		var prevChildren = viewTransitionCancelableChildren;
		viewTransitionCancelableChildren = null;
		return prevChildren;
	}
	var viewTransitionHostInstanceIdx = 0;
	function applyViewTransitionToHostInstances(fiber, name, className, collectMeasurements, stopAtNestedViewTransitions) {
		viewTransitionHostInstanceIdx = 0;
		return applyViewTransitionToHostInstancesRecursive(fiber.child, name, className, collectMeasurements, stopAtNestedViewTransitions);
	}
	function applyViewTransitionToHostInstancesRecursive(child, name, className, collectMeasurements, stopAtNestedViewTransitions) {
		for (var inViewport = !1; null !== child;) {
			if (5 === child.tag) {
				var instance = child.stateNode;
				if (null !== collectMeasurements) {
					var measurement = measureInstance(instance);
					collectMeasurements.push(measurement);
					measurement.view && (inViewport = !0);
				} else inViewport || measureInstance(instance).view && (inViewport = !0);
				shouldStartViewTransition = !0;
				applyViewTransitionName(instance, 0 === viewTransitionHostInstanceIdx ? name : name + "_" + viewTransitionHostInstanceIdx, className);
				viewTransitionHostInstanceIdx++;
			} else if (22 !== child.tag || null === child.memoizedState) 30 === child.tag && stopAtNestedViewTransitions || applyViewTransitionToHostInstancesRecursive(child.child, name, className, collectMeasurements, stopAtNestedViewTransitions) && (inViewport = !0);
			child = child.sibling;
		}
		return inViewport;
	}
	function restoreViewTransitionOnHostInstances(child, stopAtNestedViewTransitions) {
		for (; null !== child;) {
			if (5 === child.tag) restoreViewTransitionName(child.stateNode, child.memoizedProps);
			else if (22 !== child.tag || null === child.memoizedState) 30 === child.tag && stopAtNestedViewTransitions || restoreViewTransitionOnHostInstances(child.child, stopAtNestedViewTransitions);
			child = child.sibling;
		}
	}
	function commitAppearingPairViewTransitions(placement) {
		if (0 !== (placement.subtreeFlags & 18874368)) for (placement = placement.child; null !== placement;) {
			if (22 !== placement.tag || null === placement.memoizedState) {
				if (commitAppearingPairViewTransitions(placement), 30 === placement.tag && 0 !== (placement.flags & 18874368) && placement.stateNode.paired) {
					var props = placement.memoizedProps;
					if (null == props.name || "auto" === props.name) throw Error(formatProdErrorMessage(544));
					var name = props.name;
					props = getViewTransitionClassName(props.default, props.share);
					"none" !== props && (applyViewTransitionToHostInstances(placement, name, props, null, !1) || restoreViewTransitionOnHostInstances(placement.child, !1));
				}
			}
			placement = placement.sibling;
		}
	}
	function commitEnterViewTransitions(placement, gesture) {
		if (30 === placement.tag) {
			var state = placement.stateNode, props = placement.memoizedProps, name = getViewTransitionName(props, state), className = getViewTransitionClassName(props.default, state.paired ? props.share : props.enter);
			"none" !== className ? applyViewTransitionToHostInstances(placement, name, className, null, !1) ? (commitAppearingPairViewTransitions(placement), state.paired || gesture || scheduleViewTransitionEvent(placement, props.onEnter)) : restoreViewTransitionOnHostInstances(placement.child, !1) : commitAppearingPairViewTransitions(placement);
		} else if (0 !== (placement.subtreeFlags & 33554432)) for (placement = placement.child; null !== placement;) commitEnterViewTransitions(placement, gesture), placement = placement.sibling;
		else commitAppearingPairViewTransitions(placement);
	}
	function commitDeletedPairViewTransitions(deletion) {
		if (null !== appearingViewTransitions && 0 !== appearingViewTransitions.size) {
			var pairs = appearingViewTransitions;
			if (0 !== (deletion.subtreeFlags & 18874368)) for (deletion = deletion.child; null !== deletion;) {
				if (22 !== deletion.tag || null === deletion.memoizedState) {
					if (30 === deletion.tag && 0 !== (deletion.flags & 18874368)) {
						var props = deletion.memoizedProps, name = props.name;
						if (null != name && "auto" !== name) {
							var pair = pairs.get(name);
							if (void 0 !== pair) {
								var className = getViewTransitionClassName(props.default, props.share);
								"none" !== className && (applyViewTransitionToHostInstances(deletion, name, className, null, !1) ? (className = deletion.stateNode, pair.paired = className, className.paired = pair, scheduleViewTransitionEvent(deletion, props.onShare)) : restoreViewTransitionOnHostInstances(deletion.child, !1));
								pairs.delete(name);
								if (0 === pairs.size) break;
							}
						}
					}
					commitDeletedPairViewTransitions(deletion);
				}
				deletion = deletion.sibling;
			}
		}
	}
	function commitExitViewTransitions(deletion) {
		if (30 === deletion.tag) {
			var props = deletion.memoizedProps, name = getViewTransitionName(props, deletion.stateNode), pair = null !== appearingViewTransitions ? appearingViewTransitions.get(name) : void 0, className = getViewTransitionClassName(props.default, void 0 !== pair ? props.share : props.exit);
			"none" !== className && (applyViewTransitionToHostInstances(deletion, name, className, null, !1) ? void 0 !== pair ? (className = deletion.stateNode, pair.paired = className, className.paired = pair, appearingViewTransitions.delete(name), scheduleViewTransitionEvent(deletion, props.onShare)) : scheduleViewTransitionEvent(deletion, props.onExit) : restoreViewTransitionOnHostInstances(deletion.child, !1));
			null !== appearingViewTransitions && commitDeletedPairViewTransitions(deletion);
		} else if (0 !== (deletion.subtreeFlags & 33554432)) for (deletion = deletion.child; null !== deletion;) commitExitViewTransitions(deletion), deletion = deletion.sibling;
		else null !== appearingViewTransitions && commitDeletedPairViewTransitions(deletion);
	}
	function commitNestedViewTransitions(changedParent) {
		for (changedParent = changedParent.child; null !== changedParent;) {
			if (30 === changedParent.tag) {
				var props = changedParent.memoizedProps, name = getViewTransitionName(props, changedParent.stateNode);
				props = getViewTransitionClassName(props.default, props.update);
				changedParent.flags &= -5;
				"none" !== props && applyViewTransitionToHostInstances(changedParent, name, props, changedParent.memoizedState = [], !1);
			} else 0 !== (changedParent.subtreeFlags & 33554432) && commitNestedViewTransitions(changedParent);
			changedParent = changedParent.sibling;
		}
	}
	function restorePairedViewTransitions(parent) {
		if (0 !== (parent.subtreeFlags & 18874368)) for (parent = parent.child; null !== parent;) {
			if (22 !== parent.tag || null === parent.memoizedState) {
				if (30 === parent.tag && 0 !== (parent.flags & 18874368)) {
					var instance = parent.stateNode;
					null !== instance.paired && (instance.paired = null, restoreViewTransitionOnHostInstances(parent.child, !1));
				}
				restorePairedViewTransitions(parent);
			}
			parent = parent.sibling;
		}
	}
	function restoreEnterOrExitViewTransitions(fiber) {
		if (30 === fiber.tag) fiber.stateNode.paired = null, restoreViewTransitionOnHostInstances(fiber.child, !1), restorePairedViewTransitions(fiber);
		else if (0 !== (fiber.subtreeFlags & 33554432)) for (fiber = fiber.child; null !== fiber;) restoreEnterOrExitViewTransitions(fiber), fiber = fiber.sibling;
		else restorePairedViewTransitions(fiber);
	}
	function restoreNestedViewTransitions(changedParent) {
		for (changedParent = changedParent.child; null !== changedParent;) 30 === changedParent.tag ? restoreViewTransitionOnHostInstances(changedParent.child, !1) : 0 !== (changedParent.subtreeFlags & 33554432) && restoreNestedViewTransitions(changedParent), changedParent = changedParent.sibling;
	}
	function measureViewTransitionHostInstancesRecursive(parentViewTransition, child, newName, oldName, className, previousMeasurements, stopAtNestedViewTransitions) {
		for (var inViewport = !1; null !== child;) {
			if (5 === child.tag) {
				var instance = child.stateNode;
				if (null !== previousMeasurements && viewTransitionHostInstanceIdx < previousMeasurements.length) {
					var previousMeasurement = previousMeasurements[viewTransitionHostInstanceIdx], nextMeasurement = measureInstance(instance);
					if (previousMeasurement.view || nextMeasurement.view) inViewport = !0;
					var JSCompiler_temp;
					if (JSCompiler_temp = 0 === (parentViewTransition.flags & 4)) if (nextMeasurement.clip) JSCompiler_temp = !0;
					else {
						JSCompiler_temp = previousMeasurement.rect;
						var newRect = nextMeasurement.rect;
						JSCompiler_temp = JSCompiler_temp.y !== newRect.y || JSCompiler_temp.x !== newRect.x || JSCompiler_temp.height !== newRect.height || JSCompiler_temp.width !== newRect.width;
					}
					JSCompiler_temp && (parentViewTransition.flags |= 4);
					nextMeasurement.abs ? nextMeasurement = !previousMeasurement.abs : (previousMeasurement = previousMeasurement.rect, nextMeasurement = nextMeasurement.rect, nextMeasurement = previousMeasurement.height !== nextMeasurement.height || previousMeasurement.width !== nextMeasurement.width);
					nextMeasurement && (parentViewTransition.flags |= 32);
				} else parentViewTransition.flags |= 32;
				0 !== (parentViewTransition.flags & 4) && applyViewTransitionName(instance, 0 === viewTransitionHostInstanceIdx ? newName : newName + "_" + viewTransitionHostInstanceIdx, className);
				inViewport && 0 !== (parentViewTransition.flags & 4) || (null === viewTransitionCancelableChildren && (viewTransitionCancelableChildren = []), viewTransitionCancelableChildren.push(instance, 0 === viewTransitionHostInstanceIdx ? oldName : oldName + "_" + viewTransitionHostInstanceIdx, child.memoizedProps));
				viewTransitionHostInstanceIdx++;
			} else if (22 !== child.tag || null === child.memoizedState) 30 === child.tag && stopAtNestedViewTransitions ? parentViewTransition.flags |= child.flags & 32 : measureViewTransitionHostInstancesRecursive(parentViewTransition, child.child, newName, oldName, className, previousMeasurements, stopAtNestedViewTransitions) && (inViewport = !0);
			child = child.sibling;
		}
		return inViewport;
	}
	function measureNestedViewTransitions(changedParent, gesture) {
		for (changedParent = changedParent.child; null !== changedParent;) {
			if (30 === changedParent.tag) {
				var props = changedParent.memoizedProps, state = changedParent.stateNode, name = getViewTransitionName(props, state), className = getViewTransitionClassName(props.default, props.update);
				if (gesture) {
					state = state.clones;
					var previousMeasurements = null === state ? null : state.map(measureClonedInstance);
				} else previousMeasurements = changedParent.memoizedState, changedParent.memoizedState = null;
				state = changedParent;
				var child = changedParent.child;
				viewTransitionHostInstanceIdx = 0;
				name = measureViewTransitionHostInstancesRecursive(state, child, name, name, className, previousMeasurements, !1);
				0 !== (changedParent.flags & 4) && name && (gesture || scheduleViewTransitionEvent(changedParent, props.onUpdate));
			} else 0 !== (changedParent.subtreeFlags & 33554432) && measureNestedViewTransitions(changedParent, gesture);
			changedParent = changedParent.sibling;
		}
	}
	var offscreenSubtreeIsHidden = !1;
	var offscreenSubtreeWasHidden = !1;
	var offscreenDirectParentIsHidden = !1;
	var needsFormReset = !1;
	var PossiblyWeakSet = "function" === typeof WeakSet ? WeakSet : Set;
	var nextEffect = null;
	var viewTransitionContextChanged = !1;
	var inUpdateViewTransition = !1;
	var rootViewTransitionAffected = !1;
	var rootViewTransitionNameCanceled = !1;
	function commitBeforeMutationEffects(root, firstChild, committedLanes) {
		root = root.containerInfo;
		eventsEnabled = _enabled;
		root = getActiveElementDeep(root);
		if (hasSelectionCapabilities(root)) {
			if ("selectionStart" in root) var JSCompiler_temp = {
				start: root.selectionStart,
				end: root.selectionEnd
			};
			else a: {
				JSCompiler_temp = (JSCompiler_temp = root.ownerDocument) && JSCompiler_temp.defaultView || window;
				var selection = JSCompiler_temp.getSelection && JSCompiler_temp.getSelection();
				if (selection && 0 !== selection.rangeCount) {
					JSCompiler_temp = selection.anchorNode;
					var anchorOffset = selection.anchorOffset, focusNode = selection.focusNode;
					selection = selection.focusOffset;
					try {
						JSCompiler_temp.nodeType, focusNode.nodeType;
					} catch (e$21) {
						JSCompiler_temp = null;
						break a;
					}
					var length = 0, start = -1, end = -1, indexWithinAnchor = 0, indexWithinFocus = 0, node = root, parentNode = null;
					b: for (;;) {
						for (var next;;) {
							node !== JSCompiler_temp || 0 !== anchorOffset && 3 !== node.nodeType || (start = length + anchorOffset);
							node !== focusNode || 0 !== selection && 3 !== node.nodeType || (end = length + selection);
							3 === node.nodeType && (length += node.nodeValue.length);
							if (null === (next = node.firstChild)) break;
							parentNode = node;
							node = next;
						}
						for (;;) {
							if (node === root) break b;
							parentNode === JSCompiler_temp && ++indexWithinAnchor === anchorOffset && (start = length);
							parentNode === focusNode && ++indexWithinFocus === selection && (end = length);
							if (null !== (next = node.nextSibling)) break;
							node = parentNode;
							parentNode = node.parentNode;
						}
						node = next;
					}
					JSCompiler_temp = -1 === start || -1 === end ? null : {
						start,
						end
					};
				} else JSCompiler_temp = null;
			}
			JSCompiler_temp = JSCompiler_temp || {
				start: 0,
				end: 0
			};
		} else JSCompiler_temp = null;
		selectionInformation = {
			focusedElem: root,
			selectionRange: JSCompiler_temp
		};
		_enabled = !1;
		committedLanes = (committedLanes & 335544064) === committedLanes;
		nextEffect = firstChild;
		for (firstChild = committedLanes ? 9270 : 1024; null !== nextEffect;) {
			root = nextEffect;
			if (committedLanes && (JSCompiler_temp = root.deletions, null !== JSCompiler_temp)) for (anchorOffset = 0; anchorOffset < JSCompiler_temp.length; anchorOffset++) committedLanes && commitExitViewTransitions(JSCompiler_temp[anchorOffset]);
			if (null === root.alternate && 0 !== (root.flags & 2)) committedLanes && trackEnterViewTransitions(root), commitBeforeMutationEffects_complete(committedLanes);
			else {
				if (22 === root.tag) {
					if (JSCompiler_temp = root.alternate, null !== root.memoizedState) {
						null !== JSCompiler_temp && null === JSCompiler_temp.memoizedState && committedLanes && commitExitViewTransitions(JSCompiler_temp);
						commitBeforeMutationEffects_complete(committedLanes);
						continue;
					} else if (null !== JSCompiler_temp && null !== JSCompiler_temp.memoizedState) {
						committedLanes && trackEnterViewTransitions(root);
						commitBeforeMutationEffects_complete(committedLanes);
						continue;
					}
				}
				JSCompiler_temp = root.child;
				0 !== (root.subtreeFlags & firstChild) && null !== JSCompiler_temp ? (JSCompiler_temp.return = root, nextEffect = JSCompiler_temp) : (committedLanes && commitNestedViewTransitions(root), commitBeforeMutationEffects_complete(committedLanes));
			}
		}
		appearingViewTransitions = null;
	}
	function commitBeforeMutationEffects_complete(isViewTransitionEligible$jscomp$0) {
		for (; null !== nextEffect;) {
			var fiber = nextEffect, isViewTransitionEligible = isViewTransitionEligible$jscomp$0, current = fiber.alternate, flags = fiber.flags;
			switch (fiber.tag) {
				case 0:
				case 11:
				case 15: break;
				case 1:
					if (0 !== (flags & 1024) && null !== current) {
						isViewTransitionEligible = void 0;
						flags = current.memoizedProps;
						current = current.memoizedState;
						var instance = fiber.stateNode;
						try {
							var resolvedPrevProps = resolveClassComponentProps(fiber.type, flags);
							isViewTransitionEligible = instance.getSnapshotBeforeUpdate(resolvedPrevProps, current);
							instance.__reactInternalSnapshotBeforeUpdate = isViewTransitionEligible;
						} catch (error) {
							captureCommitPhaseError(fiber, fiber.return, error);
						}
					}
					break;
				case 3:
					if (0 !== (flags & 1024)) {
						if (current = fiber.stateNode.containerInfo, isViewTransitionEligible = current.nodeType, 9 === isViewTransitionEligible) clearContainerSparingly(current);
						else if (1 === isViewTransitionEligible) switch (current.nodeName) {
							case "HEAD":
							case "HTML":
							case "BODY":
								clearContainerSparingly(current);
								break;
							default: current.textContent = "";
						}
					}
					break;
				case 5:
				case 26:
				case 27:
				case 6:
				case 4:
				case 17: break;
				case 30:
					isViewTransitionEligible && null !== current && (isViewTransitionEligible = getViewTransitionName(current.memoizedProps, current.stateNode), flags = fiber.memoizedProps, flags = getViewTransitionClassName(flags.default, flags.update), "none" !== flags && applyViewTransitionToHostInstances(current, isViewTransitionEligible, flags, current.memoizedState = [], !0));
					break;
				default: if (0 !== (flags & 1024)) throw Error(formatProdErrorMessage(163));
			}
			current = fiber.sibling;
			if (null !== current) {
				current.return = fiber.return;
				nextEffect = current;
				break;
			}
			nextEffect = fiber.return;
		}
	}
	function commitLayoutEffectOnFiber(finishedRoot, current, finishedWork) {
		var flags = finishedWork.flags;
		switch (finishedWork.tag) {
			case 0:
			case 11:
			case 15:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				flags & 4 && commitHookEffectListMount(5, finishedWork);
				break;
			case 1:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				if (flags & 4) if (finishedRoot = finishedWork.stateNode, null === current) try {
					finishedRoot.componentDidMount();
				} catch (error) {
					captureCommitPhaseError(finishedWork, finishedWork.return, error);
				}
				else {
					var prevProps = resolveClassComponentProps(finishedWork.type, current.memoizedProps);
					current = current.memoizedState;
					try {
						finishedRoot.componentDidUpdate(prevProps, current, finishedRoot.__reactInternalSnapshotBeforeUpdate);
					} catch (error$146) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error$146);
					}
				}
				flags & 64 && commitClassCallbacks(finishedWork);
				flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
				break;
			case 3:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				if (flags & 64 && (finishedRoot = finishedWork.updateQueue, null !== finishedRoot)) {
					current = null;
					if (null !== finishedWork.child) switch (finishedWork.child.tag) {
						case 27:
						case 5:
							current = finishedWork.child.stateNode;
							break;
						case 1: current = finishedWork.child.stateNode;
					}
					try {
						commitCallbacks(finishedRoot, current);
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
				}
				break;
			case 27: null === current && flags & 4 && commitHostSingletonAcquisition(finishedWork);
			case 26:
			case 5:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				null === current && flags & 4 && commitHostMount(finishedWork);
				flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
				break;
			case 12:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				break;
			case 31:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
				break;
			case 13:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
				flags & 64 && (finishedRoot = finishedWork.memoizedState, null !== finishedRoot && (finishedRoot = finishedRoot.dehydrated, null !== finishedRoot && (finishedWork = retryDehydratedSuspenseBoundary.bind(null, finishedWork), registerSuspenseInstanceRetry(finishedRoot, finishedWork))));
				break;
			case 22:
				flags = null !== finishedWork.memoizedState || offscreenSubtreeIsHidden;
				if (!flags) {
					var newOffscreenSubtreeWasHidden = null !== current && null !== current.memoizedState || offscreenSubtreeWasHidden;
					current = offscreenSubtreeIsHidden;
					prevProps = offscreenSubtreeWasHidden;
					offscreenSubtreeIsHidden = flags;
					(offscreenSubtreeWasHidden = newOffscreenSubtreeWasHidden) && !prevProps ? (flags = 2, 0 !== (finishedWork.subtreeFlags & 8772) && (flags |= 1), recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, flags)) : recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
					offscreenSubtreeIsHidden = current;
					offscreenSubtreeWasHidden = prevProps;
				}
				break;
			case 30:
				recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
				flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
				break;
			case 7: flags & 512 && safelyAttachRef(finishedWork, finishedWork.return);
			default: recursivelyTraverseLayoutEffects(finishedRoot, finishedWork);
		}
	}
	function hideOrUnhideAllChildren(parentFiber, isHidden) {
		for (parentFiber = parentFiber.child; null !== parentFiber;) hideOrUnhideAllChildrenOnFiber(parentFiber, isHidden), parentFiber = parentFiber.sibling;
	}
	function hideOrUnhideAllChildrenOnFiber(fiber, isHidden) {
		switch (fiber.tag) {
			case 5:
			case 26:
				try {
					var instance = fiber.stateNode;
					if (isHidden) {
						var style = instance.style;
						"function" === typeof style.setProperty ? style.setProperty("display", "none", "important") : style.display = "none";
					} else {
						var instance$jscomp$0 = fiber.stateNode, styleProp = fiber.memoizedProps.style, display = void 0 !== styleProp && null !== styleProp && styleProp.hasOwnProperty("display") ? styleProp.display : null;
						instance$jscomp$0.style.display = null == display || "boolean" === typeof display ? "" : ("" + display).trim();
					}
				} catch (error) {
					captureCommitPhaseError(fiber, fiber.return, error);
				}
				hideOrUnhideNearestPortals(fiber, isHidden);
				break;
			case 6:
				try {
					fiber.stateNode.nodeValue = isHidden ? "" : fiber.memoizedProps, viewTransitionMutationContext = !0;
				} catch (error) {
					captureCommitPhaseError(fiber, fiber.return, error);
				}
				break;
			case 18:
				try {
					var instance$jscomp$1 = fiber.stateNode;
					isHidden ? hideOrUnhideDehydratedBoundary(instance$jscomp$1, !0) : hideOrUnhideDehydratedBoundary(fiber.stateNode, !1);
				} catch (error) {
					captureCommitPhaseError(fiber, fiber.return, error);
				}
				break;
			case 22:
			case 23:
				null === fiber.memoizedState && hideOrUnhideAllChildren(fiber, isHidden);
				break;
			default: hideOrUnhideAllChildren(fiber, isHidden);
		}
	}
	function hideOrUnhideNearestPortals(parentFiber, isHidden$jscomp$0) {
		if (parentFiber.subtreeFlags & 67108864) for (parentFiber = parentFiber.child; null !== parentFiber;) {
			a: {
				var fiber = parentFiber, isHidden = isHidden$jscomp$0;
				switch (fiber.tag) {
					case 4:
						hideOrUnhideAllChildrenOnFiber(fiber, isHidden);
						break a;
					case 22:
						null === fiber.memoizedState && hideOrUnhideNearestPortals(fiber, isHidden);
						break a;
					default: hideOrUnhideNearestPortals(fiber, isHidden);
				}
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function detachFiberAfterEffects(fiber) {
		var alternate = fiber.alternate;
		null !== alternate && (fiber.alternate = null, detachFiberAfterEffects(alternate));
		fiber.child = null;
		fiber.deletions = null;
		fiber.sibling = null;
		5 === fiber.tag && (alternate = fiber.stateNode, null !== alternate && detachDeletedInstance(alternate));
		fiber.stateNode = null;
		fiber.return = null;
		fiber.dependencies = null;
		fiber.memoizedProps = null;
		fiber.memoizedState = null;
		fiber.pendingProps = null;
		fiber.stateNode = null;
		fiber.updateQueue = null;
	}
	var hostParent = null;
	var hostParentIsContainer = !1;
	function recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, parent) {
		for (parent = parent.child; null !== parent;) commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, parent), parent = parent.sibling;
	}
	function commitDeletionEffectsOnFiber(finishedRoot, nearestMountedAncestor, deletedFiber) {
		if (injectedHook && "function" === typeof injectedHook.onCommitFiberUnmount) try {
			injectedHook.onCommitFiberUnmount(rendererID, deletedFiber);
		} catch (err) {}
		switch (deletedFiber.tag) {
			case 26:
				offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				deletedFiber.memoizedState ? deletedFiber.memoizedState.count-- : deletedFiber.stateNode && !offscreenSubtreeWasHidden && (deletedFiber = deletedFiber.stateNode, deletedFiber.parentNode.removeChild(deletedFiber));
				break;
			case 27:
				offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
				commitFragmentInstanceDeletionEffects(deletedFiber);
				var prevHostParent = hostParent, prevHostParentIsContainer = hostParentIsContainer;
				isSingletonScope(deletedFiber.type) && (hostParent = deletedFiber.stateNode, hostParentIsContainer = !1);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				releaseSingletonInstance(deletedFiber.stateNode, deletedFiber.type, deletedFiber.memoizedProps);
				hostParent = prevHostParent;
				hostParentIsContainer = prevHostParentIsContainer;
				break;
			case 5: offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor), commitFragmentInstanceDeletionEffects(deletedFiber);
			case 6:
				6 === deletedFiber.tag && commitFragmentInstanceDeletionEffects(deletedFiber);
				prevHostParent = hostParent;
				prevHostParentIsContainer = hostParentIsContainer;
				hostParent = null;
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				hostParent = prevHostParent;
				hostParentIsContainer = prevHostParentIsContainer;
				if (null !== hostParent) if (hostParentIsContainer) try {
					(9 === hostParent.nodeType ? hostParent.body : "HTML" === hostParent.nodeName ? hostParent.ownerDocument.body : hostParent).removeChild(deletedFiber.stateNode), viewTransitionMutationContext = !0;
				} catch (error) {
					captureCommitPhaseError(deletedFiber, nearestMountedAncestor, error);
				}
				else try {
					hostParent.removeChild(deletedFiber.stateNode), viewTransitionMutationContext = !0;
				} catch (error) {
					captureCommitPhaseError(deletedFiber, nearestMountedAncestor, error);
				}
				break;
			case 18:
				null !== hostParent && (hostParentIsContainer ? (finishedRoot = hostParent, clearHydrationBoundary(9 === finishedRoot.nodeType ? finishedRoot.body : "HTML" === finishedRoot.nodeName ? finishedRoot.ownerDocument.body : finishedRoot, deletedFiber.stateNode), retryIfBlockedOn(finishedRoot)) : clearHydrationBoundary(hostParent, deletedFiber.stateNode));
				break;
			case 4:
				prevHostParent = hostParent;
				prevHostParentIsContainer = hostParentIsContainer;
				hostParent = deletedFiber.stateNode.containerInfo;
				hostParentIsContainer = !0;
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				hostParent = prevHostParent;
				hostParentIsContainer = prevHostParentIsContainer;
				break;
			case 0:
			case 11:
			case 14:
			case 15:
				commitHookEffectListUnmount(2, deletedFiber, nearestMountedAncestor);
				offscreenSubtreeWasHidden || commitHookEffectListUnmount(4, deletedFiber, nearestMountedAncestor);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			case 1:
				offscreenSubtreeWasHidden || (safelyDetachRef(deletedFiber, nearestMountedAncestor), prevHostParent = deletedFiber.stateNode, "function" === typeof prevHostParent.componentWillUnmount && safelyCallComponentWillUnmount(deletedFiber, nearestMountedAncestor, prevHostParent));
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			case 21:
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			case 22:
				offscreenSubtreeWasHidden = (prevHostParent = offscreenSubtreeWasHidden) || null !== deletedFiber.memoizedState;
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				offscreenSubtreeWasHidden = prevHostParent;
				break;
			case 30:
				safelyDetachRef(deletedFiber, nearestMountedAncestor);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			case 7:
				offscreenSubtreeWasHidden || safelyDetachRef(deletedFiber, nearestMountedAncestor);
				recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
				break;
			default: recursivelyTraverseDeletionEffects(finishedRoot, nearestMountedAncestor, deletedFiber);
		}
	}
	function commitActivityHydrationCallbacks(finishedRoot, finishedWork) {
		if (null === finishedWork.memoizedState && (finishedRoot = finishedWork.alternate, null !== finishedRoot && (finishedRoot = finishedRoot.memoizedState, null !== finishedRoot))) {
			finishedRoot = finishedRoot.dehydrated;
			try {
				retryIfBlockedOn(finishedRoot);
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
		}
	}
	function commitSuspenseHydrationCallbacks(finishedRoot, finishedWork) {
		if (null === finishedWork.memoizedState && (finishedRoot = finishedWork.alternate, null !== finishedRoot && (finishedRoot = finishedRoot.memoizedState, null !== finishedRoot && (finishedRoot = finishedRoot.dehydrated, null !== finishedRoot)))) try {
			retryIfBlockedOn(finishedRoot);
		} catch (error) {
			captureCommitPhaseError(finishedWork, finishedWork.return, error);
		}
	}
	function getRetryCache(finishedWork) {
		switch (finishedWork.tag) {
			case 31:
			case 13:
			case 19:
				var retryCache = finishedWork.stateNode;
				null === retryCache && (retryCache = finishedWork.stateNode = new PossiblyWeakSet());
				return retryCache;
			case 22: return finishedWork = finishedWork.stateNode, retryCache = finishedWork._retryCache, null === retryCache && (retryCache = finishedWork._retryCache = new PossiblyWeakSet()), retryCache;
			default: throw Error(formatProdErrorMessage(435, finishedWork.tag));
		}
	}
	function attachSuspenseRetryListeners(finishedWork, wakeables) {
		var retryCache = getRetryCache(finishedWork);
		wakeables.forEach(function(wakeable) {
			if (!retryCache.has(wakeable)) {
				retryCache.add(wakeable);
				var retry = resolveRetryWakeable.bind(null, finishedWork, wakeable);
				wakeable.then(retry, retry);
			}
		});
	}
	function recursivelyTraverseMutationEffects(root$jscomp$0, parentFiber, lanes) {
		var deletions = parentFiber.deletions;
		if (null !== deletions) for (var i = 0; i < deletions.length; i++) {
			var childToDelete = deletions[i], root = root$jscomp$0, returnFiber = parentFiber, parent = returnFiber;
			a: for (; null !== parent;) {
				switch (parent.tag) {
					case 27:
						if (isSingletonScope(parent.type)) {
							hostParent = parent.stateNode;
							hostParentIsContainer = !1;
							break a;
						}
						break;
					case 5:
						hostParent = parent.stateNode;
						hostParentIsContainer = !1;
						break a;
					case 3:
					case 4:
						hostParent = parent.stateNode.containerInfo;
						hostParentIsContainer = !0;
						break a;
				}
				parent = parent.return;
			}
			if (null === hostParent) throw Error(formatProdErrorMessage(160));
			commitDeletionEffectsOnFiber(root, returnFiber, childToDelete);
			hostParent = null;
			hostParentIsContainer = !1;
			root = childToDelete.alternate;
			null !== root && (root.return = null);
			childToDelete.return = null;
		}
		if (parentFiber.subtreeFlags & 13886) for (parentFiber = parentFiber.child; null !== parentFiber;) commitMutationEffectsOnFiber(parentFiber, root$jscomp$0, lanes), parentFiber = parentFiber.sibling;
	}
	var currentHoistableRoot = null;
	function commitMutationEffectsOnFiber(finishedWork, root, lanes) {
		var current = finishedWork.alternate, flags = finishedWork.flags;
		switch (finishedWork.tag) {
			case 0:
			case 11:
			case 14:
			case 15:
				if (flags & 4 && (current = finishedWork.updateQueue, current = null !== current ? current.events : null, null !== current)) for (var ii = 0; ii < current.length; ii++) {
					var _eventPayloads$ii2 = current[ii];
					_eventPayloads$ii2.ref.impl = _eventPayloads$ii2.nextImpl;
				}
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 4 && (commitHookEffectListUnmount(3, finishedWork, finishedWork.return), commitHookEffectListMount(3, finishedWork), commitHookEffectListUnmount(5, finishedWork, finishedWork.return));
				break;
			case 1:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				flags & 64 && offscreenSubtreeIsHidden && (finishedWork = finishedWork.updateQueue, null !== finishedWork && (root = finishedWork.callbacks, null !== root && (lanes = finishedWork.shared.hiddenCallbacks, finishedWork.shared.hiddenCallbacks = null === lanes ? root : lanes.concat(root))));
				break;
			case 26:
				ii = currentHoistableRoot;
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				if (flags & 4) if (flags = null !== current ? current.memoizedState : null, lanes = finishedWork.memoizedState, null === current) if (null === lanes) if (null === finishedWork.stateNode) if (offscreenSubtreeIsHidden) finishedWork.stateNode = createHoistableInstance(finishedWork.type, finishedWork.memoizedProps, root.containerInfo, finishedWork);
				else {
					a: {
						root = finishedWork.type;
						lanes = finishedWork.memoizedProps;
						flags = ii.ownerDocument || ii;
						b: switch (root) {
							case "title":
								current = flags.getElementsByTagName("title")[0];
								if (!current || current[internalHoistableMarker] || current[internalInstanceKey] || "http://www.w3.org/2000/svg" === current.namespaceURI || current.hasAttribute("itemprop")) current = flags.createElement(root), flags.head.insertBefore(current, flags.querySelector("head > title"));
								setInitialProperties(current, root, lanes);
								current[internalInstanceKey] = finishedWork;
								markNodeAsHoistable(current);
								root = current;
								break a;
							case "link":
								if (ii = getHydratableHoistableCache("link", "href", flags).get(root + (lanes.href || ""))) {
									for (_eventPayloads$ii2 = 0; _eventPayloads$ii2 < ii.length; _eventPayloads$ii2++) if (current = ii[_eventPayloads$ii2], current.getAttribute("href") === (null == lanes.href || "" === lanes.href ? null : lanes.href) && current.getAttribute("rel") === (null == lanes.rel ? null : lanes.rel) && current.getAttribute("title") === (null == lanes.title ? null : lanes.title) && current.getAttribute("crossorigin") === (null == lanes.crossOrigin ? null : lanes.crossOrigin)) {
										ii.splice(_eventPayloads$ii2, 1);
										break b;
									}
								}
								current = flags.createElement(root);
								setInitialProperties(current, root, lanes);
								flags.head.appendChild(current);
								break;
							case "meta":
								if (ii = getHydratableHoistableCache("meta", "content", flags).get(root + (lanes.content || ""))) {
									for (_eventPayloads$ii2 = 0; _eventPayloads$ii2 < ii.length; _eventPayloads$ii2++) if (current = ii[_eventPayloads$ii2], current.getAttribute("content") === (null == lanes.content ? null : "" + lanes.content) && current.getAttribute("name") === (null == lanes.name ? null : lanes.name) && current.getAttribute("property") === (null == lanes.property ? null : lanes.property) && current.getAttribute("http-equiv") === (null == lanes.httpEquiv ? null : lanes.httpEquiv) && current.getAttribute("charset") === (null == lanes.charSet ? null : lanes.charSet)) {
										ii.splice(_eventPayloads$ii2, 1);
										break b;
									}
								}
								current = flags.createElement(root);
								setInitialProperties(current, root, lanes);
								flags.head.appendChild(current);
								break;
							default: throw Error(formatProdErrorMessage(468, root));
						}
						current[internalInstanceKey] = finishedWork;
						markNodeAsHoistable(current);
						root = current;
					}
					finishedWork.stateNode = root;
				}
				else offscreenSubtreeIsHidden || mountHoistable(ii, finishedWork.type, finishedWork.stateNode);
				else finishedWork.stateNode = acquireResource(ii, lanes, finishedWork.memoizedProps);
				else flags !== lanes ? (null === flags ? (root = current.stateNode, null === root || offscreenSubtreeWasHidden || root.parentNode.removeChild(root)) : flags.count--, null === lanes ? offscreenSubtreeIsHidden || mountHoistable(ii, finishedWork.type, finishedWork.stateNode) : acquireResource(ii, lanes, finishedWork.memoizedProps)) : null === lanes && null !== finishedWork.stateNode && commitHostUpdate(finishedWork, finishedWork.memoizedProps, current.memoizedProps);
				break;
			case 27:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				null !== current && flags & 4 && commitHostUpdate(finishedWork, finishedWork.memoizedProps, current.memoizedProps);
				break;
			case 5:
				ii = offscreenDirectParentIsHidden;
				offscreenDirectParentIsHidden = !1;
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				offscreenDirectParentIsHidden = ii;
				commitReconciliationEffects(finishedWork);
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				if (finishedWork.flags & 32) {
					root = finishedWork.stateNode;
					try {
						setTextContent(root, ""), viewTransitionMutationContext = !0;
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
				}
				flags & 4 && null != finishedWork.stateNode && (root = finishedWork.memoizedProps, commitHostUpdate(finishedWork, root, null !== current ? current.memoizedProps : root));
				flags & 1024 && (needsFormReset = !0);
				break;
			case 6:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				if (flags & 4) {
					if (null === finishedWork.stateNode) throw Error(formatProdErrorMessage(162));
					root = finishedWork.memoizedProps;
					lanes = finishedWork.stateNode;
					try {
						lanes.nodeValue = root, viewTransitionMutationContext = !0;
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
				}
				break;
			case 3:
				viewTransitionMutationContext = !1;
				tagCaches = null;
				ii = currentHoistableRoot;
				currentHoistableRoot = getHoistableRoot(root.containerInfo);
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				currentHoistableRoot = ii;
				commitReconciliationEffects(finishedWork);
				if (flags & 4 && null !== current && current.memoizedState.isDehydrated) try {
					retryIfBlockedOn(root.containerInfo);
				} catch (error) {
					captureCommitPhaseError(finishedWork, finishedWork.return, error);
				}
				needsFormReset && (needsFormReset = !1, recursivelyResetForms(finishedWork));
				viewTransitionMutationContext = !1;
				break;
			case 4:
				flags = offscreenDirectParentIsHidden;
				offscreenDirectParentIsHidden = offscreenSubtreeIsHidden;
				current = pushMutationContext();
				ii = currentHoistableRoot;
				currentHoistableRoot = getHoistableRoot(finishedWork.stateNode.containerInfo);
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				currentHoistableRoot = ii;
				viewTransitionMutationContext && inUpdateViewTransition && (rootViewTransitionAffected = !0);
				viewTransitionMutationContext = current;
				offscreenDirectParentIsHidden = flags;
				break;
			case 12:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				break;
			case 31:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 4 && (root = finishedWork.updateQueue, null !== root && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, root)));
				break;
			case 13:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				finishedWork.child.flags & 8192 && null !== finishedWork.memoizedState !== (null !== current && null !== current.memoizedState) && (globalMostRecentFallbackTime = now());
				flags & 4 && (root = finishedWork.updateQueue, null !== root && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, root)));
				break;
			case 22:
				ii = null !== finishedWork.memoizedState;
				_eventPayloads$ii2 = null !== current && null !== current.memoizedState;
				var prevOffscreenSubtreeIsHidden = offscreenSubtreeIsHidden, prevOffscreenSubtreeWasHidden = offscreenSubtreeWasHidden, prevOffscreenDirectParentIsHidden$166 = offscreenDirectParentIsHidden;
				offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden || ii;
				offscreenDirectParentIsHidden = prevOffscreenDirectParentIsHidden$166 || ii;
				offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden || _eventPayloads$ii2;
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				offscreenSubtreeWasHidden = prevOffscreenSubtreeWasHidden;
				offscreenDirectParentIsHidden = prevOffscreenDirectParentIsHidden$166;
				offscreenSubtreeIsHidden = prevOffscreenSubtreeIsHidden;
				commitReconciliationEffects(finishedWork);
				flags & 8192 && (root = finishedWork.stateNode, root._visibility = ii ? root._visibility & -2 : root._visibility | 1, !ii || null === current || _eventPayloads$ii2 || offscreenSubtreeIsHidden || offscreenSubtreeWasHidden || (root = _eventPayloads$ii2 || offscreenSubtreeWasHidden, lanes = offscreenSubtreeIsHidden, current = offscreenSubtreeWasHidden, offscreenSubtreeIsHidden = ii || offscreenSubtreeIsHidden, offscreenSubtreeWasHidden = root, recursivelyTraverseDisappearLayoutEffects(finishedWork, 2), offscreenSubtreeIsHidden = lanes, offscreenSubtreeWasHidden = current), !ii && offscreenDirectParentIsHidden || hideOrUnhideAllChildren(finishedWork, ii));
				flags & 4 && (root = finishedWork.updateQueue, null !== root && (lanes = root.retryQueue, null !== lanes && (root.retryQueue = null, attachSuspenseRetryListeners(finishedWork, lanes))));
				break;
			case 19:
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				flags & 4 && (root = finishedWork.updateQueue, null !== root && (finishedWork.updateQueue = null, attachSuspenseRetryListeners(finishedWork, root)));
				break;
			case 30:
				flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return));
				flags = pushMutationContext();
				ii = inUpdateViewTransition;
				_eventPayloads$ii2 = (lanes & 335544064) === lanes;
				prevOffscreenSubtreeIsHidden = finishedWork.memoizedProps;
				inUpdateViewTransition = _eventPayloads$ii2 && "none" !== getViewTransitionClassName(prevOffscreenSubtreeIsHidden.default, prevOffscreenSubtreeIsHidden.update);
				recursivelyTraverseMutationEffects(root, finishedWork, lanes);
				commitReconciliationEffects(finishedWork);
				_eventPayloads$ii2 && null !== current && viewTransitionMutationContext && (finishedWork.flags |= 4);
				inUpdateViewTransition = ii;
				viewTransitionMutationContext = flags;
				break;
			case 21: break;
			case 7: flags & 512 && (offscreenSubtreeWasHidden || null === current || safelyDetachRef(current, current.return)), current && null !== current.stateNode && (current.stateNode._fragmentFiber = finishedWork);
			default: recursivelyTraverseMutationEffects(root, finishedWork, lanes), commitReconciliationEffects(finishedWork);
		}
	}
	function commitReconciliationEffects(finishedWork) {
		var flags = finishedWork.flags;
		if (flags & 2) {
			try {
				for (var hostParentFiber, parentFiber = finishedWork.return; null !== parentFiber;) {
					if (isHostParent(parentFiber)) {
						hostParentFiber = parentFiber;
						break;
					}
					parentFiber = parentFiber.return;
				}
				parentFiber = null;
				for (var parent = finishedWork.return; null !== parent;) {
					if (isFragmentInstanceParent(parent)) {
						var fragmentInstance = parent.stateNode;
						null === parentFiber ? parentFiber = [fragmentInstance] : parentFiber.push(fragmentInstance);
					}
					if (isFragmentInstanceHostBoundary(parent)) break;
					parent = parent.return;
				}
				var JSCompiler_inline_result = parentFiber;
				if (null == hostParentFiber) throw Error(formatProdErrorMessage(160));
				switch (hostParentFiber.tag) {
					case 27:
						var parent$jscomp$0 = hostParentFiber.stateNode;
						insertOrAppendPlacementNode(finishedWork, getHostSibling(finishedWork), parent$jscomp$0, JSCompiler_inline_result);
						break;
					case 5:
						var parent$149 = hostParentFiber.stateNode;
						hostParentFiber.flags & 32 && (setTextContent(parent$149, ""), hostParentFiber.flags &= -33);
						insertOrAppendPlacementNode(finishedWork, getHostSibling(finishedWork), parent$149, JSCompiler_inline_result);
						break;
					case 3:
					case 4:
						var parent$151 = hostParentFiber.stateNode.containerInfo;
						insertOrAppendPlacementNodeIntoContainer(finishedWork, getHostSibling(finishedWork), parent$151, JSCompiler_inline_result);
						break;
					default: throw Error(formatProdErrorMessage(161));
				}
			} catch (error) {
				captureCommitPhaseError(finishedWork, finishedWork.return, error);
			}
			finishedWork.flags &= -3;
		}
		flags & 4096 && (finishedWork.flags &= -4097);
	}
	function recursivelyResetForms(parentFiber) {
		if (parentFiber.subtreeFlags & 1024) for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var fiber = parentFiber;
			recursivelyResetForms(fiber);
			5 === fiber.tag && fiber.flags & 1024 && (fiber = fiber.stateNode, _enabled = !0, fiber.reset(), _enabled = !1);
			parentFiber = parentFiber.sibling;
		}
	}
	function recursivelyTraverseAfterMutationEffects(root, parentFiber) {
		if (parentFiber.subtreeFlags & 9270) for (parentFiber = parentFiber.child; null !== parentFiber;) commitAfterMutationEffectsOnFiber(parentFiber, root), parentFiber = parentFiber.sibling;
		else measureNestedViewTransitions(parentFiber, !1);
	}
	function commitAfterMutationEffectsOnFiber(finishedWork, root) {
		var current = finishedWork.alternate;
		if (null === current) commitEnterViewTransitions(finishedWork, !1);
		else switch (finishedWork.tag) {
			case 3:
				rootViewTransitionNameCanceled = viewTransitionContextChanged = !1;
				pushViewTransitionCancelableScope();
				recursivelyTraverseAfterMutationEffects(root, finishedWork);
				if (!viewTransitionContextChanged && !rootViewTransitionAffected) {
					finishedWork = viewTransitionCancelableChildren;
					if (null !== finishedWork) for (var i = 0; i < finishedWork.length; i += 3) {
						current = finishedWork[i];
						var oldName = finishedWork[i + 1];
						restoreViewTransitionName(current, finishedWork[i + 2]);
						current = current.ownerDocument.documentElement;
						null !== current && current.animate({
							opacity: [0, 0],
							pointerEvents: ["none", "none"]
						}, {
							duration: 0,
							fill: "forwards",
							pseudoElement: "::view-transition-group(" + oldName + ")"
						});
					}
					finishedWork = root.containerInfo;
					finishedWork = 9 === finishedWork.nodeType ? finishedWork.documentElement : finishedWork.ownerDocument.documentElement;
					null !== finishedWork && "" === finishedWork.style.viewTransitionName && (finishedWork.style.viewTransitionName = "none", finishedWork.animate({
						opacity: [0, 0],
						pointerEvents: ["none", "none"]
					}, {
						duration: 0,
						fill: "forwards",
						pseudoElement: "::view-transition-group(root)"
					}), finishedWork.animate({
						width: [0, 0],
						height: [0, 0]
					}, {
						duration: 0,
						fill: "forwards",
						pseudoElement: "::view-transition"
					}));
					rootViewTransitionNameCanceled = !0;
				}
				viewTransitionCancelableChildren = null;
				break;
			case 5:
				recursivelyTraverseAfterMutationEffects(root, finishedWork);
				break;
			case 4:
				i = viewTransitionContextChanged;
				viewTransitionContextChanged = !1;
				recursivelyTraverseAfterMutationEffects(root, finishedWork);
				viewTransitionContextChanged && (rootViewTransitionAffected = !0);
				viewTransitionContextChanged = i;
				break;
			case 22:
				null === finishedWork.memoizedState && (null !== current.memoizedState ? commitEnterViewTransitions(finishedWork, !1) : recursivelyTraverseAfterMutationEffects(root, finishedWork));
				break;
			case 30:
				i = viewTransitionContextChanged;
				oldName = pushViewTransitionCancelableScope();
				viewTransitionContextChanged = !1;
				recursivelyTraverseAfterMutationEffects(root, finishedWork);
				viewTransitionContextChanged && (finishedWork.flags |= 4);
				var props = finishedWork.memoizedProps, state = finishedWork.stateNode;
				root = getViewTransitionName(props, state);
				state = getViewTransitionName(current.memoizedProps, state);
				var className = getViewTransitionClassName(props.default, props.update);
				"none" === className ? root = !1 : (props = current.memoizedState, current.memoizedState = null, current = finishedWork.child, viewTransitionHostInstanceIdx = 0, root = measureViewTransitionHostInstancesRecursive(finishedWork, current, root, state, className, props, !0), viewTransitionHostInstanceIdx !== (null === props ? 0 : props.length) && (finishedWork.flags |= 32));
				0 !== (finishedWork.flags & 4) && root ? (scheduleViewTransitionEvent(finishedWork, finishedWork.memoizedProps.onUpdate), viewTransitionCancelableChildren = oldName) : null !== oldName && (oldName.push.apply(oldName, viewTransitionCancelableChildren), viewTransitionCancelableChildren = oldName);
				viewTransitionContextChanged = 0 !== (finishedWork.flags & 32) ? !0 : i;
				break;
			default: recursivelyTraverseAfterMutationEffects(root, finishedWork);
		}
	}
	function recursivelyTraverseLayoutEffects(root, parentFiber) {
		if (parentFiber.subtreeFlags & 8772) for (parentFiber = parentFiber.child; null !== parentFiber;) commitLayoutEffectOnFiber(root, parentFiber.alternate, parentFiber), parentFiber = parentFiber.sibling;
	}
	function recursivelyTraverseDisappearLayoutEffects(parentFiber, layoutEffectTraversalFlags$jscomp$0) {
		for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var finishedWork = parentFiber, layoutEffectTraversalFlags = layoutEffectTraversalFlags$jscomp$0;
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 14:
				case 15:
					commitHookEffectListUnmount(4, finishedWork, finishedWork.return);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 1:
					safelyDetachRef(finishedWork, finishedWork.return);
					var instance = finishedWork.stateNode;
					"function" === typeof instance.componentWillUnmount && safelyCallComponentWillUnmount(finishedWork, finishedWork.return, instance);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 27: 0 !== (layoutEffectTraversalFlags & 2) && releaseSingletonInstance(finishedWork.stateNode, finishedWork.type, finishedWork.memoizedProps);
				case 5:
					safelyDetachRef(finishedWork, finishedWork.return);
					5 !== finishedWork.tag && 27 !== finishedWork.tag || commitFragmentInstanceDeletionEffects(finishedWork);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 6:
					commitFragmentInstanceDeletionEffects(finishedWork);
					break;
				case 26:
					safelyDetachRef(finishedWork, finishedWork.return);
					instance = finishedWork.stateNode;
					null !== finishedWork.memoizedState || null === instance || offscreenSubtreeWasHidden || instance.parentNode.removeChild(instance);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 22:
					null === finishedWork.memoizedState && recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 30:
					safelyDetachRef(finishedWork, finishedWork.return);
					recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
					break;
				case 7: safelyDetachRef(finishedWork, finishedWork.return);
				default: recursivelyTraverseDisappearLayoutEffects(finishedWork, layoutEffectTraversalFlags);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function recursivelyTraverseReappearLayoutEffects(finishedRoot$jscomp$0, parentFiber, layoutEffectTraversalFlags) {
		layoutEffectTraversalFlags = 0 !== (parentFiber.subtreeFlags & 8772) ? layoutEffectTraversalFlags : layoutEffectTraversalFlags & -2;
		for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var current = parentFiber.alternate, finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags, includeWorkInProgressEffects = 0 !== (layoutEffectTraversalFlags & 1);
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 15:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					commitHookEffectListMount(4, finishedWork);
					break;
				case 1:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					current = finishedWork;
					finishedRoot = current.stateNode;
					if ("function" === typeof finishedRoot.componentDidMount) try {
						finishedRoot.componentDidMount();
					} catch (error) {
						captureCommitPhaseError(current, current.return, error);
					}
					current = finishedWork;
					finishedRoot = current.updateQueue;
					if (null !== finishedRoot) {
						var instance = current.stateNode;
						try {
							var hiddenCallbacks = finishedRoot.shared.hiddenCallbacks;
							if (null !== hiddenCallbacks) for (finishedRoot.shared.hiddenCallbacks = null, finishedRoot = 0; finishedRoot < hiddenCallbacks.length; finishedRoot++) callCallback(hiddenCallbacks[finishedRoot], instance);
						} catch (error) {
							captureCommitPhaseError(current, current.return, error);
						}
					}
					includeWorkInProgressEffects && flags & 64 && commitClassCallbacks(finishedWork);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 27: 0 !== (layoutEffectTraversalFlags & 2) && commitHostSingletonAcquisition(finishedWork);
				case 5:
					5 !== finishedWork.tag && 27 !== finishedWork.tag || commitFragmentInstanceInsertionEffects(finishedWork);
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					includeWorkInProgressEffects && null === current && flags & 4 && commitHostMount(finishedWork);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 6:
					commitFragmentInstanceInsertionEffects(finishedWork);
					break;
				case 26:
					instance = finishedWork.stateNode;
					null !== finishedWork.memoizedState || null === instance || offscreenSubtreeIsHidden || mountHoistable(getHoistableRoot(instance.ownerDocument), finishedWork.type, instance);
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					includeWorkInProgressEffects && null === current && flags & 4 && commitHostMount(finishedWork);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 12:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					break;
				case 31:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					includeWorkInProgressEffects && flags & 4 && commitActivityHydrationCallbacks(finishedRoot, finishedWork);
					break;
				case 13:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					includeWorkInProgressEffects && flags & 4 && commitSuspenseHydrationCallbacks(finishedRoot, finishedWork);
					break;
				case 22:
					null === finishedWork.memoizedState && recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 30:
					recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
					safelyAttachRef(finishedWork, finishedWork.return);
					break;
				case 7: safelyAttachRef(finishedWork, finishedWork.return);
				default: recursivelyTraverseReappearLayoutEffects(finishedRoot, finishedWork, layoutEffectTraversalFlags);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function commitOffscreenPassiveMountEffects(current, finishedWork) {
		var previousCache = null;
		null !== current && null !== current.memoizedState && null !== current.memoizedState.cachePool && (previousCache = current.memoizedState.cachePool.pool);
		current = null;
		null !== finishedWork.memoizedState && null !== finishedWork.memoizedState.cachePool && (current = finishedWork.memoizedState.cachePool.pool);
		current !== previousCache && (null != current && current.refCount++, null != previousCache && releaseCache(previousCache));
	}
	function commitCachePassiveMountEffect(current, finishedWork) {
		current = null;
		null !== finishedWork.alternate && (current = finishedWork.alternate.memoizedState.cache);
		finishedWork = finishedWork.memoizedState.cache;
		finishedWork !== current && (finishedWork.refCount++, null != current && releaseCache(current));
	}
	function recursivelyTraversePassiveMountEffects(root, parentFiber, committedLanes, committedTransitions) {
		var isViewTransitionEligible = (committedLanes & 335544064) === committedLanes;
		if (parentFiber.subtreeFlags & (isViewTransitionEligible ? 10262 : 10256)) for (parentFiber = parentFiber.child; null !== parentFiber;) commitPassiveMountOnFiber(root, parentFiber, committedLanes, committedTransitions), parentFiber = parentFiber.sibling;
		else isViewTransitionEligible && restoreNestedViewTransitions(parentFiber);
	}
	function commitPassiveMountOnFiber(finishedRoot, finishedWork, committedLanes, committedTransitions) {
		var isViewTransitionEligible = (committedLanes & 335544064) === committedLanes;
		isViewTransitionEligible && null === finishedWork.alternate && null !== finishedWork.return && null !== finishedWork.return.alternate && restoreEnterOrExitViewTransitions(finishedWork);
		var flags = finishedWork.flags;
		switch (finishedWork.tag) {
			case 0:
			case 11:
			case 15:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				flags & 2048 && commitHookEffectListMount(9, finishedWork);
				break;
			case 1:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			case 3:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				isViewTransitionEligible && rootViewTransitionNameCanceled && (finishedRoot = finishedRoot.containerInfo, finishedRoot = 9 === finishedRoot.nodeType ? finishedRoot.body : "HTML" === finishedRoot.nodeName ? finishedRoot.ownerDocument.body : finishedRoot, "root" === finishedRoot.style.viewTransitionName && (finishedRoot.style.viewTransitionName = ""), finishedRoot = finishedRoot.ownerDocument.documentElement, null !== finishedRoot && "none" === finishedRoot.style.viewTransitionName && (finishedRoot.style.viewTransitionName = ""));
				flags & 2048 && (flags = null, null !== finishedWork.alternate && (flags = finishedWork.alternate.memoizedState.cache), finishedWork = finishedWork.memoizedState.cache, finishedWork !== flags && (finishedWork.refCount++, null != flags && releaseCache(flags)));
				break;
			case 12:
				if (flags & 2048) {
					recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
					flags = finishedWork.stateNode;
					try {
						var _finishedWork$memoize2 = finishedWork.memoizedProps, id = _finishedWork$memoize2.id, onPostCommit = _finishedWork$memoize2.onPostCommit;
						"function" === typeof onPostCommit && onPostCommit(id, null === finishedWork.alternate ? "mount" : "update", flags.passiveEffectDuration, -0);
					} catch (error) {
						captureCommitPhaseError(finishedWork, finishedWork.return, error);
					}
				} else recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			case 31:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			case 13:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			case 23: break;
			case 22:
				_finishedWork$memoize2 = finishedWork.stateNode;
				id = finishedWork.alternate;
				null !== finishedWork.memoizedState ? (isViewTransitionEligible && null !== id && null === id.memoizedState && restoreEnterOrExitViewTransitions(id), _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions) : recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork)) : (isViewTransitionEligible && null !== id && null !== id.memoizedState && restoreEnterOrExitViewTransitions(finishedWork), _finishedWork$memoize2._visibility & 2 ? recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions) : (_finishedWork$memoize2._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, 0 !== (finishedWork.subtreeFlags & 10256) || !1)));
				flags & 2048 && commitOffscreenPassiveMountEffects(id, finishedWork);
				break;
			case 24:
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
				break;
			case 30:
				isViewTransitionEligible && (flags = finishedWork.alternate, null !== flags && (restoreViewTransitionOnHostInstances(flags.child, !0), restoreViewTransitionOnHostInstances(finishedWork.child, !0)));
				recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
				break;
			default: recursivelyTraversePassiveMountEffects(finishedRoot, finishedWork, committedLanes, committedTransitions);
		}
	}
	function recursivelyTraverseReconnectPassiveEffects(finishedRoot$jscomp$0, parentFiber, committedLanes$jscomp$0, committedTransitions$jscomp$0, includeWorkInProgressEffects) {
		includeWorkInProgressEffects = includeWorkInProgressEffects && (0 !== (parentFiber.subtreeFlags & 10256) || !1);
		for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, committedLanes = committedLanes$jscomp$0, committedTransitions = committedTransitions$jscomp$0, flags = finishedWork.flags;
			switch (finishedWork.tag) {
				case 0:
				case 11:
				case 15:
					recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
					commitHookEffectListMount(8, finishedWork);
					break;
				case 23: break;
				case 22:
					var instance = finishedWork.stateNode;
					null !== finishedWork.memoizedState ? instance._visibility & 2 ? recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects) : recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork) : (instance._visibility |= 2, recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects));
					includeWorkInProgressEffects && flags & 2048 && commitOffscreenPassiveMountEffects(finishedWork.alternate, finishedWork);
					break;
				case 24:
					recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
					includeWorkInProgressEffects && flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
					break;
				default: recursivelyTraverseReconnectPassiveEffects(finishedRoot, finishedWork, committedLanes, committedTransitions, includeWorkInProgressEffects);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function recursivelyTraverseAtomicPassiveEffects(finishedRoot$jscomp$0, parentFiber) {
		if (parentFiber.subtreeFlags & 10256) for (parentFiber = parentFiber.child; null !== parentFiber;) {
			var finishedRoot = finishedRoot$jscomp$0, finishedWork = parentFiber, flags = finishedWork.flags;
			switch (finishedWork.tag) {
				case 22:
					recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
					flags & 2048 && commitOffscreenPassiveMountEffects(finishedWork.alternate, finishedWork);
					break;
				case 24:
					recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
					flags & 2048 && commitCachePassiveMountEffect(finishedWork.alternate, finishedWork);
					break;
				default: recursivelyTraverseAtomicPassiveEffects(finishedRoot, finishedWork);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	var suspenseyCommitFlag = 8192;
	function recursivelyAccumulateSuspenseyCommit(parentFiber, committedLanes, suspendedState) {
		if (parentFiber.subtreeFlags & suspenseyCommitFlag) for (parentFiber = parentFiber.child; null !== parentFiber;) accumulateSuspenseyCommitOnFiber(parentFiber, committedLanes, suspendedState), parentFiber = parentFiber.sibling;
	}
	function accumulateSuspenseyCommitOnFiber(fiber, committedLanes, suspendedState) {
		switch (fiber.tag) {
			case 26:
				recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
				fiber.flags & suspenseyCommitFlag && (null !== fiber.memoizedState ? suspendResource(suspendedState, currentHoistableRoot, fiber.memoizedState, fiber.memoizedProps) : (fiber = fiber.stateNode, (committedLanes & 335544128) === committedLanes && suspendInstance(suspendedState, fiber)));
				break;
			case 5:
				recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
				fiber.flags & suspenseyCommitFlag && (fiber = fiber.stateNode, (committedLanes & 335544128) === committedLanes && suspendInstance(suspendedState, fiber));
				break;
			case 3:
			case 4:
				var previousHoistableRoot = currentHoistableRoot;
				currentHoistableRoot = getHoistableRoot(fiber.stateNode.containerInfo);
				recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
				currentHoistableRoot = previousHoistableRoot;
				break;
			case 22:
				null === fiber.memoizedState && (previousHoistableRoot = fiber.alternate, null !== previousHoistableRoot && null !== previousHoistableRoot.memoizedState ? (previousHoistableRoot = suspenseyCommitFlag, suspenseyCommitFlag = 16777216, recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState), suspenseyCommitFlag = previousHoistableRoot) : recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState));
				break;
			case 30:
				if (0 !== (fiber.flags & suspenseyCommitFlag) && (previousHoistableRoot = fiber.memoizedProps.name, null != previousHoistableRoot && "auto" !== previousHoistableRoot)) {
					var state = fiber.stateNode;
					state.paired = null;
					null === appearingViewTransitions && (appearingViewTransitions = /* @__PURE__ */ new Map());
					appearingViewTransitions.set(previousHoistableRoot, state);
				}
				recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
				break;
			default: recursivelyAccumulateSuspenseyCommit(fiber, committedLanes, suspendedState);
		}
	}
	function detachAlternateSiblings(parentFiber) {
		var previousFiber = parentFiber.alternate;
		if (null !== previousFiber && (parentFiber = previousFiber.child, null !== parentFiber)) {
			previousFiber.child = null;
			do
				previousFiber = parentFiber.sibling, parentFiber.sibling = null, parentFiber = previousFiber;
			while (null !== parentFiber);
		}
	}
	function recursivelyTraversePassiveUnmountEffects(parentFiber) {
		var deletions = parentFiber.deletions;
		if (0 !== (parentFiber.flags & 16)) {
			if (null !== deletions) for (var i = 0; i < deletions.length; i++) {
				var childToDelete = deletions[i];
				nextEffect = childToDelete;
				commitPassiveUnmountEffectsInsideOfDeletedTree_begin(childToDelete, parentFiber);
			}
			detachAlternateSiblings(parentFiber);
		}
		if (parentFiber.subtreeFlags & 10256) for (parentFiber = parentFiber.child; null !== parentFiber;) commitPassiveUnmountOnFiber(parentFiber), parentFiber = parentFiber.sibling;
	}
	function commitPassiveUnmountOnFiber(finishedWork) {
		switch (finishedWork.tag) {
			case 0:
			case 11:
			case 15:
				recursivelyTraversePassiveUnmountEffects(finishedWork);
				finishedWork.flags & 2048 && commitHookEffectListUnmount(9, finishedWork, finishedWork.return);
				break;
			case 3:
				recursivelyTraversePassiveUnmountEffects(finishedWork);
				break;
			case 12:
				recursivelyTraversePassiveUnmountEffects(finishedWork);
				break;
			case 22:
				var instance = finishedWork.stateNode;
				null !== finishedWork.memoizedState && instance._visibility & 2 && (null === finishedWork.return || 13 !== finishedWork.return.tag) ? (instance._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(finishedWork)) : recursivelyTraversePassiveUnmountEffects(finishedWork);
				break;
			default: recursivelyTraversePassiveUnmountEffects(finishedWork);
		}
	}
	function recursivelyTraverseDisconnectPassiveEffects(parentFiber) {
		var deletions = parentFiber.deletions;
		if (0 !== (parentFiber.flags & 16)) {
			if (null !== deletions) for (var i = 0; i < deletions.length; i++) {
				var childToDelete = deletions[i];
				nextEffect = childToDelete;
				commitPassiveUnmountEffectsInsideOfDeletedTree_begin(childToDelete, parentFiber);
			}
			detachAlternateSiblings(parentFiber);
		}
		for (parentFiber = parentFiber.child; null !== parentFiber;) {
			deletions = parentFiber;
			switch (deletions.tag) {
				case 0:
				case 11:
				case 15:
					commitHookEffectListUnmount(8, deletions, deletions.return);
					recursivelyTraverseDisconnectPassiveEffects(deletions);
					break;
				case 22:
					i = deletions.stateNode;
					i._visibility & 2 && (i._visibility &= -3, recursivelyTraverseDisconnectPassiveEffects(deletions));
					break;
				default: recursivelyTraverseDisconnectPassiveEffects(deletions);
			}
			parentFiber = parentFiber.sibling;
		}
	}
	function commitPassiveUnmountEffectsInsideOfDeletedTree_begin(deletedSubtreeRoot, nearestMountedAncestor) {
		for (; null !== nextEffect;) {
			var fiber = nextEffect;
			switch (fiber.tag) {
				case 0:
				case 11:
				case 15:
					commitHookEffectListUnmount(8, fiber, nearestMountedAncestor);
					break;
				case 23:
				case 22:
					if (null !== fiber.memoizedState && null !== fiber.memoizedState.cachePool) {
						var cache = fiber.memoizedState.cachePool.pool;
						null != cache && cache.refCount++;
					}
					break;
				case 24: releaseCache(fiber.memoizedState.cache);
			}
			cache = fiber.child;
			if (null !== cache) cache.return = fiber, nextEffect = cache;
			else a: for (fiber = deletedSubtreeRoot; null !== nextEffect;) {
				cache = nextEffect;
				var sibling = cache.sibling, returnFiber = cache.return;
				detachFiberAfterEffects(cache);
				if (cache === fiber) {
					nextEffect = null;
					break a;
				}
				if (null !== sibling) {
					sibling.return = returnFiber;
					nextEffect = sibling;
					break a;
				}
				nextEffect = returnFiber;
			}
		}
	}
	var DefaultAsyncDispatcher = {
		getCacheForType: function(resourceType) {
			var cache = readContext(CacheContext), cacheForType = cache.data.get(resourceType);
			void 0 === cacheForType && (cacheForType = resourceType(), cache.data.set(resourceType, cacheForType));
			return cacheForType;
		},
		cacheSignal: function() {
			return readContext(CacheContext).controller.signal;
		}
	};
	var PossiblyWeakMap = "function" === typeof WeakMap ? WeakMap : Map;
	var executionContext = 0;
	var workInProgressRoot = null;
	var workInProgress = null;
	var workInProgressRootRenderLanes = 0;
	var workInProgressSuspendedReason = 0;
	var workInProgressThrownValue = null;
	var workInProgressRootDidSkipSuspendedSiblings = !1;
	var workInProgressRootIsPrerendering = !1;
	var workInProgressRootDidAttachPingListener = !1;
	var entangledRenderLanes = 0;
	var workInProgressRootExitStatus = 0;
	var workInProgressRootSkippedLanes = 0;
	var workInProgressRootInterleavedUpdatedLanes = 0;
	var workInProgressRootPingedLanes = 0;
	var workInProgressDeferredLane = 0;
	var workInProgressSuspendedRetryLanes = 0;
	var workInProgressRootConcurrentErrors = null;
	var workInProgressRootRecoverableErrors = null;
	var workInProgressRootDidIncludeRecursiveRenderUpdate = !1;
	var globalMostRecentFallbackTime = 0;
	var globalMostRecentTransitionTime = 0;
	var workInProgressRootRenderTargetTime = 1e400;
	var workInProgressTransitions = null;
	var legacyErrorBoundariesThatAlreadyFailed = null;
	var pendingEffectsStatus = 0;
	var pendingEffectsRoot = null;
	var pendingFinishedWork = null;
	var pendingEffectsLanes = 0;
	var pendingEffectsRemainingLanes = 0;
	var pendingPassiveTransitions = null;
	var pendingRecoverableErrors = null;
	var pendingViewTransition = null;
	var pendingViewTransitionEvents = null;
	var pendingTransitionTypes = null;
	var nestedUpdateCount = 0;
	var rootWithNestedUpdates = null;
	function requestUpdateLane() {
		return 0 !== (executionContext & 2) && 0 !== workInProgressRootRenderLanes ? workInProgressRootRenderLanes & -workInProgressRootRenderLanes : null !== ReactSharedInternals.T ? requestTransitionLane() : resolveUpdatePriority();
	}
	function requestDeferredLane() {
		if (0 === workInProgressDeferredLane) if (0 === (workInProgressRootRenderLanes & 536870912) || isHydrating) {
			var lane = nextTransitionDeferredLane;
			nextTransitionDeferredLane <<= 1;
			0 === (nextTransitionDeferredLane & 3932160) && (nextTransitionDeferredLane = 262144);
			workInProgressDeferredLane = lane;
		} else workInProgressDeferredLane = 536870912;
		lane = suspenseHandlerStackCursor.current;
		null !== lane && (lane.flags |= 32);
		return workInProgressDeferredLane;
	}
	function scheduleViewTransitionEvent(fiber, callback) {
		if (null != callback) {
			var state = fiber.stateNode, instance = state.ref;
			null === instance && (instance = state.ref = createViewTransitionInstance(getViewTransitionName(fiber.memoizedProps, state)));
			null === pendingViewTransitionEvents && (pendingViewTransitionEvents = []);
			pendingViewTransitionEvents.push(callback.bind(null, instance));
		}
	}
	function scheduleUpdateOnFiber(root, fiber, lane) {
		if (root === workInProgressRoot && (2 === workInProgressSuspendedReason || 9 === workInProgressSuspendedReason) || null !== root.cancelPendingCommit) prepareFreshStack(root, 0), markRootSuspended(root, workInProgressRootRenderLanes, workInProgressDeferredLane, !1);
		markRootUpdated$1(root, lane);
		if (0 === (executionContext & 2) || root !== workInProgressRoot) root === workInProgressRoot && (0 === (executionContext & 2) && (workInProgressRootInterleavedUpdatedLanes |= lane), 4 === workInProgressRootExitStatus && markRootSuspended(root, workInProgressRootRenderLanes, workInProgressDeferredLane, !1)), ensureRootIsScheduled(root);
	}
	function performWorkOnRoot(root$jscomp$0, lanes, forceSync) {
		if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(327));
		var shouldTimeSlice = !forceSync && 0 === (lanes & 127) && 0 === (lanes & root$jscomp$0.expiredLanes) || checkIfRootIsPrerendering(root$jscomp$0, lanes), exitStatus = shouldTimeSlice ? renderRootConcurrent(root$jscomp$0, lanes) : renderRootSync(root$jscomp$0, lanes, !0), renderWasConcurrent = shouldTimeSlice;
		do {
			if (0 === exitStatus) {
				workInProgressRootIsPrerendering && !shouldTimeSlice && markRootSuspended(root$jscomp$0, lanes, 0, !1);
				break;
			} else {
				forceSync = root$jscomp$0.current.alternate;
				if (renderWasConcurrent && !isRenderConsistentWithExternalStores(forceSync)) {
					exitStatus = renderRootSync(root$jscomp$0, lanes, !1);
					renderWasConcurrent = !1;
					continue;
				}
				if (2 === exitStatus) {
					renderWasConcurrent = lanes;
					if (root$jscomp$0.errorRecoveryDisabledLanes & renderWasConcurrent) var JSCompiler_inline_result = 0;
					else JSCompiler_inline_result = root$jscomp$0.pendingLanes & -536870913, JSCompiler_inline_result = 0 !== JSCompiler_inline_result ? JSCompiler_inline_result : JSCompiler_inline_result & 536870912 ? 536870912 : 0;
					if (0 !== JSCompiler_inline_result) {
						lanes = JSCompiler_inline_result;
						a: {
							var root = root$jscomp$0;
							exitStatus = workInProgressRootConcurrentErrors;
							var wasRootDehydrated = root.current.memoizedState.isDehydrated;
							wasRootDehydrated && (prepareFreshStack(root, JSCompiler_inline_result).flags |= 256);
							JSCompiler_inline_result = renderRootSync(root, JSCompiler_inline_result, !1);
							if (2 !== JSCompiler_inline_result && 6 !== JSCompiler_inline_result) {
								if (workInProgressRootDidAttachPingListener && !wasRootDehydrated) {
									root.errorRecoveryDisabledLanes |= renderWasConcurrent;
									workInProgressRootInterleavedUpdatedLanes |= renderWasConcurrent;
									exitStatus = 4;
									break a;
								}
								renderWasConcurrent = workInProgressRootRecoverableErrors;
								workInProgressRootRecoverableErrors = exitStatus;
								null !== renderWasConcurrent && (null === workInProgressRootRecoverableErrors ? workInProgressRootRecoverableErrors = renderWasConcurrent : workInProgressRootRecoverableErrors.push.apply(workInProgressRootRecoverableErrors, renderWasConcurrent));
							}
							exitStatus = JSCompiler_inline_result;
						}
						renderWasConcurrent = !1;
						if (2 !== exitStatus) continue;
					}
				}
				if (1 === exitStatus) {
					prepareFreshStack(root$jscomp$0, 0);
					markRootSuspended(root$jscomp$0, lanes, 0, !0);
					break;
				}
				a: {
					shouldTimeSlice = root$jscomp$0;
					renderWasConcurrent = exitStatus;
					switch (renderWasConcurrent) {
						case 0:
						case 1: throw Error(formatProdErrorMessage(345));
						case 4: if ((lanes & 4194048) !== lanes && (lanes & 62914560) !== lanes) break;
						case 6:
							markRootSuspended(shouldTimeSlice, lanes, workInProgressDeferredLane, !workInProgressRootDidSkipSuspendedSiblings);
							break a;
						case 2:
							workInProgressRootRecoverableErrors = null;
							break;
						case 3:
						case 5: break;
						default: throw Error(formatProdErrorMessage(329));
					}
					if ((lanes & 62914560) === lanes && (exitStatus = globalMostRecentFallbackTime + 300 - now(), 10 < exitStatus)) {
						markRootSuspended(shouldTimeSlice, lanes, workInProgressDeferredLane, !workInProgressRootDidSkipSuspendedSiblings);
						if (0 !== getNextLanes(shouldTimeSlice, 0, !0)) break a;
						pendingEffectsLanes = lanes;
						shouldTimeSlice.timeoutHandle = scheduleTimeout(completeRootWhenReady.bind(null, shouldTimeSlice, forceSync, workInProgressRootRecoverableErrors, workInProgressTransitions, workInProgressRootDidIncludeRecursiveRenderUpdate, lanes, workInProgressDeferredLane, workInProgressRootInterleavedUpdatedLanes, workInProgressSuspendedRetryLanes, workInProgressRootDidSkipSuspendedSiblings, renderWasConcurrent, "Throttled", -0, 0), exitStatus);
						break a;
					}
					completeRootWhenReady(shouldTimeSlice, forceSync, workInProgressRootRecoverableErrors, workInProgressTransitions, workInProgressRootDidIncludeRecursiveRenderUpdate, lanes, workInProgressDeferredLane, workInProgressRootInterleavedUpdatedLanes, workInProgressSuspendedRetryLanes, workInProgressRootDidSkipSuspendedSiblings, renderWasConcurrent, null, -0, 0);
				}
			}
			break;
		} while (1);
		ensureRootIsScheduled(root$jscomp$0);
	}
	function completeRootWhenReady(root, finishedWork, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason, completedRenderStartTime, completedRenderEndTime) {
		root.timeoutHandle = -1;
		var subtreeFlags = finishedWork.subtreeFlags, isViewTransitionEligible = (lanes & 335544064) === lanes;
		suspendedCommitReason = null;
		if (isViewTransitionEligible || subtreeFlags & 8192 || 16785408 === (subtreeFlags & 16785408)) {
			if (suspendedCommitReason = {
				stylesheets: null,
				count: 0,
				imgCount: 0,
				imgBytes: 0,
				suspenseyImages: [],
				waitingForImages: !0,
				waitingForViewTransition: !1,
				unsuspend: noop$1
			}, appearingViewTransitions = null, accumulateSuspenseyCommitOnFiber(finishedWork, lanes, suspendedCommitReason), isViewTransitionEligible && (subtreeFlags = suspendedCommitReason, isViewTransitionEligible = root.containerInfo, isViewTransitionEligible = (9 === isViewTransitionEligible.nodeType ? isViewTransitionEligible : isViewTransitionEligible.ownerDocument).__reactViewTransition, null != isViewTransitionEligible && (subtreeFlags.count++, subtreeFlags.waitingForViewTransition = !0, subtreeFlags = onUnsuspend.bind(subtreeFlags), isViewTransitionEligible.finished.then(subtreeFlags, subtreeFlags))), subtreeFlags = (lanes & 62914560) === lanes ? globalMostRecentFallbackTime - now() : (lanes & 4194048) === lanes ? globalMostRecentTransitionTime - now() : 0, subtreeFlags = waitForCommitToBeReady(suspendedCommitReason, subtreeFlags), null !== subtreeFlags) {
				pendingEffectsLanes = lanes;
				root.cancelPendingCommit = subtreeFlags(completeRoot.bind(null, root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason, null, completedRenderStartTime, completedRenderEndTime));
				markRootSuspended(root, lanes, spawnedLane, !didSkipSuspendedSiblings);
				return;
			}
		}
		completeRoot(root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedCommitReason);
	}
	function isRenderConsistentWithExternalStores(finishedWork) {
		for (var node = finishedWork;;) {
			var tag = node.tag;
			if ((0 === tag || 11 === tag || 15 === tag) && node.flags & 16384 && (tag = node.updateQueue, null !== tag && (tag = tag.stores, null !== tag))) for (var i = 0; i < tag.length; i++) {
				var check = tag[i], getSnapshot = check.getSnapshot;
				check = check.value;
				try {
					if (!objectIs(getSnapshot(), check)) return !1;
				} catch (error) {
					return !1;
				}
			}
			tag = node.child;
			if (node.subtreeFlags & 16384 && null !== tag) tag.return = node, node = tag;
			else {
				if (node === finishedWork) break;
				for (; null === node.sibling;) {
					if (null === node.return || node.return === finishedWork) return !0;
					node = node.return;
				}
				node.sibling.return = node.return;
				node = node.sibling;
			}
		}
		return !0;
	}
	function markRootSuspended(root, suspendedLanes, spawnedLane, didAttemptEntireTree) {
		suspendedLanes = getEntangledLanes(root, suspendedLanes);
		suspendedLanes &= ~workInProgressRootPingedLanes;
		suspendedLanes &= ~workInProgressRootInterleavedUpdatedLanes;
		root.suspendedLanes |= suspendedLanes;
		root.pingedLanes &= ~suspendedLanes;
		didAttemptEntireTree && (root.warmLanes |= suspendedLanes);
		didAttemptEntireTree = root.expirationTimes;
		for (var lanes = suspendedLanes; 0 < lanes;) {
			var index$6 = 31 - clz32(lanes), lane = 1 << index$6;
			didAttemptEntireTree[index$6] = -1;
			lanes &= ~lane;
		}
		0 !== spawnedLane && markSpawnedDeferredLane(root, spawnedLane, suspendedLanes);
	}
	function flushSyncWork$1() {
		return 0 === (executionContext & 6) ? (flushSyncWorkAcrossRoots_impl(0, !1), !1) : !0;
	}
	function resetWorkInProgressStack() {
		if (null !== workInProgress) {
			if (0 === workInProgressSuspendedReason) var interruptedWork = workInProgress.return;
			else interruptedWork = workInProgress, lastContextDependency = currentlyRenderingFiber$1 = null, resetHooksOnUnwind(interruptedWork), thenableState$1 = null, thenableIndexCounter$1 = 0, interruptedWork = workInProgress;
			for (; null !== interruptedWork;) unwindInterruptedWork(interruptedWork.alternate, interruptedWork), interruptedWork = interruptedWork.return;
			workInProgress = null;
		}
	}
	function prepareFreshStack(root, lanes) {
		var timeoutHandle = root.timeoutHandle;
		-1 !== timeoutHandle && (root.timeoutHandle = -1, cancelTimeout(timeoutHandle));
		timeoutHandle = root.cancelPendingCommit;
		null !== timeoutHandle && (root.cancelPendingCommit = null, timeoutHandle());
		pendingEffectsLanes = 0;
		resetWorkInProgressStack();
		workInProgressRoot = root;
		workInProgress = timeoutHandle = createWorkInProgress(root.current, null);
		workInProgressRootRenderLanes = lanes;
		workInProgressSuspendedReason = 0;
		workInProgressThrownValue = null;
		workInProgressRootDidSkipSuspendedSiblings = !1;
		workInProgressRootIsPrerendering = checkIfRootIsPrerendering(root, lanes);
		workInProgressRootDidAttachPingListener = !1;
		workInProgressSuspendedRetryLanes = workInProgressDeferredLane = workInProgressRootPingedLanes = workInProgressRootInterleavedUpdatedLanes = workInProgressRootSkippedLanes = workInProgressRootExitStatus = 0;
		workInProgressRootRecoverableErrors = workInProgressRootConcurrentErrors = null;
		workInProgressRootDidIncludeRecursiveRenderUpdate = !1;
		entangledRenderLanes = getEntangledLanes(root, lanes);
		finishQueueingConcurrentUpdates();
		return timeoutHandle;
	}
	function handleThrow(root, thrownValue) {
		currentlyRenderingFiber = null;
		ReactSharedInternals.H = ContextOnlyDispatcher;
		thrownValue === SuspenseException || thrownValue === SuspenseActionException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 3) : thrownValue === SuspenseyCommitException ? (thrownValue = getSuspendedThenable(), workInProgressSuspendedReason = 4) : workInProgressSuspendedReason = thrownValue === SelectiveHydrationException ? 8 : null !== thrownValue && "object" === typeof thrownValue && "function" === typeof thrownValue.then ? 6 : 1;
		workInProgressThrownValue = thrownValue;
		null === workInProgress && (workInProgressRootExitStatus = 1, logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current)));
	}
	function shouldRemainOnPreviousScreen() {
		var handler = suspenseHandlerStackCursor.current;
		return null === handler ? !0 : (workInProgressRootRenderLanes & 4194048) === workInProgressRootRenderLanes ? null === shellBoundary ? !0 : !1 : (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes || 0 !== (workInProgressRootRenderLanes & 536870912) ? handler === shellBoundary : !1;
	}
	function pushDispatcher() {
		var prevDispatcher = ReactSharedInternals.H;
		ReactSharedInternals.H = ContextOnlyDispatcher;
		return null === prevDispatcher ? ContextOnlyDispatcher : prevDispatcher;
	}
	function pushAsyncDispatcher() {
		var prevAsyncDispatcher = ReactSharedInternals.A;
		ReactSharedInternals.A = DefaultAsyncDispatcher;
		return prevAsyncDispatcher;
	}
	function renderDidSuspendDelayIfPossible() {
		workInProgressRootExitStatus = 4;
		workInProgressRootDidSkipSuspendedSiblings || (workInProgressRootRenderLanes & 4194048) !== workInProgressRootRenderLanes && null !== suspenseHandlerStackCursor.current || (workInProgressRootIsPrerendering = !0);
		0 === (workInProgressRootSkippedLanes & 0x7ffffff) && 0 === (workInProgressRootInterleavedUpdatedLanes & 0x7ffffff) || null === workInProgressRoot || markRootSuspended(workInProgressRoot, workInProgressRootRenderLanes, workInProgressDeferredLane, !1);
	}
	function renderRootSync(root, lanes, shouldYieldForPrerendering) {
		var prevExecutionContext = executionContext;
		executionContext |= 2;
		var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
		if (workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes) workInProgressTransitions = null, prepareFreshStack(root, lanes);
		lanes = !1;
		var exitStatus = workInProgressRootExitStatus;
		a: do
			try {
				if (0 !== workInProgressSuspendedReason && null !== workInProgress) {
					var unitOfWork = workInProgress, thrownValue = workInProgressThrownValue;
					switch (workInProgressSuspendedReason) {
						case 8:
							resetWorkInProgressStack();
							exitStatus = 6;
							break a;
						case 3:
						case 2:
						case 9:
						case 6:
							null === suspenseHandlerStackCursor.current && (lanes = !0);
							var reason = workInProgressSuspendedReason;
							workInProgressSuspendedReason = 0;
							workInProgressThrownValue = null;
							throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
							if (shouldYieldForPrerendering && workInProgressRootIsPrerendering) {
								exitStatus = 0;
								break a;
							}
							break;
						default: reason = workInProgressSuspendedReason, workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, reason);
					}
				}
				workLoopSync();
				exitStatus = workInProgressRootExitStatus;
				break;
			} catch (thrownValue$184) {
				handleThrow(root, thrownValue$184);
			}
		while (1);
		lanes && root.shellSuspendCounter++;
		lastContextDependency = currentlyRenderingFiber$1 = null;
		executionContext = prevExecutionContext;
		ReactSharedInternals.H = prevDispatcher;
		ReactSharedInternals.A = prevAsyncDispatcher;
		null === workInProgress && (workInProgressRoot = null, workInProgressRootRenderLanes = 0, finishQueueingConcurrentUpdates());
		return exitStatus;
	}
	function workLoopSync() {
		for (; null !== workInProgress;) performUnitOfWork(workInProgress);
	}
	function renderRootConcurrent(root, lanes) {
		var prevExecutionContext = executionContext;
		executionContext |= 2;
		var prevDispatcher = pushDispatcher(), prevAsyncDispatcher = pushAsyncDispatcher();
		workInProgressRoot !== root || workInProgressRootRenderLanes !== lanes ? (workInProgressTransitions = null, workInProgressRootRenderTargetTime = now() + 500, prepareFreshStack(root, lanes)) : workInProgressRootIsPrerendering = checkIfRootIsPrerendering(root, lanes);
		a: do
			try {
				if (0 !== workInProgressSuspendedReason && null !== workInProgress) {
					lanes = workInProgress;
					var thrownValue = workInProgressThrownValue;
					b: switch (workInProgressSuspendedReason) {
						case 1:
							workInProgressSuspendedReason = 0;
							workInProgressThrownValue = null;
							throwAndUnwindWorkLoop(root, lanes, thrownValue, 1);
							break;
						case 2:
						case 9:
							if (isThenableResolved(thrownValue)) {
								workInProgressSuspendedReason = 0;
								workInProgressThrownValue = null;
								replaySuspendedUnitOfWork(lanes);
								break;
							}
							lanes = function() {
								2 !== workInProgressSuspendedReason && 9 !== workInProgressSuspendedReason || workInProgressRoot !== root || (workInProgressSuspendedReason = 7);
								ensureRootIsScheduled(root);
							};
							thrownValue.then(lanes, lanes);
							break a;
						case 3:
							workInProgressSuspendedReason = 7;
							break a;
						case 4:
							workInProgressSuspendedReason = 5;
							break a;
						case 7:
							isThenableResolved(thrownValue) ? (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, replaySuspendedUnitOfWork(lanes)) : (workInProgressSuspendedReason = 0, workInProgressThrownValue = null, throwAndUnwindWorkLoop(root, lanes, thrownValue, 7));
							break;
						case 5:
							var resource = null;
							switch (workInProgress.tag) {
								case 26: resource = workInProgress.memoizedState;
								case 5:
								case 27:
									var hostFiber = workInProgress;
									if (resource ? preloadResource(resource) : hostFiber.stateNode.complete) {
										workInProgressSuspendedReason = 0;
										workInProgressThrownValue = null;
										var sibling = hostFiber.sibling;
										if (null !== sibling) workInProgress = sibling;
										else {
											var returnFiber = hostFiber.return;
											null !== returnFiber ? (workInProgress = returnFiber, completeUnitOfWork(returnFiber)) : workInProgress = null;
										}
										break b;
									}
							}
							workInProgressSuspendedReason = 0;
							workInProgressThrownValue = null;
							throwAndUnwindWorkLoop(root, lanes, thrownValue, 5);
							break;
						case 6:
							workInProgressSuspendedReason = 0;
							workInProgressThrownValue = null;
							throwAndUnwindWorkLoop(root, lanes, thrownValue, 6);
							break;
						case 8:
							resetWorkInProgressStack();
							workInProgressRootExitStatus = 6;
							break a;
						default: throw Error(formatProdErrorMessage(462));
					}
				}
				workLoopConcurrentByScheduler();
				break;
			} catch (thrownValue$186) {
				handleThrow(root, thrownValue$186);
			}
		while (1);
		lastContextDependency = currentlyRenderingFiber$1 = null;
		ReactSharedInternals.H = prevDispatcher;
		ReactSharedInternals.A = prevAsyncDispatcher;
		executionContext = prevExecutionContext;
		if (null !== workInProgress) return 0;
		workInProgressRoot = null;
		workInProgressRootRenderLanes = 0;
		finishQueueingConcurrentUpdates();
		return workInProgressRootExitStatus;
	}
	function workLoopConcurrentByScheduler() {
		for (; null !== workInProgress && !shouldYield();) performUnitOfWork(workInProgress);
	}
	function performUnitOfWork(unitOfWork) {
		var next = beginWork(unitOfWork.alternate, unitOfWork, entangledRenderLanes);
		unitOfWork.memoizedProps = unitOfWork.pendingProps;
		null === next ? completeUnitOfWork(unitOfWork) : workInProgress = next;
	}
	function replaySuspendedUnitOfWork(unitOfWork) {
		var next = unitOfWork;
		var current = next.alternate;
		switch (next.tag) {
			case 15:
			case 0:
				next = replayFunctionComponent(current, next, next.pendingProps, next.type, void 0, workInProgressRootRenderLanes);
				break;
			case 11:
				next = replayFunctionComponent(current, next, next.pendingProps, next.type.render, next.ref, workInProgressRootRenderLanes);
				break;
			case 5:
				resetHooksOnUnwind(next);
				var fiber = next;
				fiber === hydrationParentFiber && (isHydrating ? (popToNextHostParent(fiber), 5 === fiber.tag && null != fiber.stateNode && (nextHydratableInstance = fiber.stateNode)) : (popToNextHostParent(fiber), isHydrating = !0));
			default: unwindInterruptedWork(current, next), next = workInProgress = resetWorkInProgress(next, entangledRenderLanes), next = beginWork(current, next, entangledRenderLanes);
		}
		unitOfWork.memoizedProps = unitOfWork.pendingProps;
		null === next ? completeUnitOfWork(unitOfWork) : workInProgress = next;
	}
	function throwAndUnwindWorkLoop(root, unitOfWork, thrownValue, suspendedReason) {
		lastContextDependency = currentlyRenderingFiber$1 = null;
		resetHooksOnUnwind(unitOfWork);
		thenableState$1 = null;
		thenableIndexCounter$1 = 0;
		var returnFiber = unitOfWork.return;
		try {
			if (throwException(root, returnFiber, unitOfWork, thrownValue, workInProgressRootRenderLanes)) {
				workInProgressRootExitStatus = 1;
				logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current));
				workInProgress = null;
				return;
			}
		} catch (error) {
			if (null !== returnFiber) throw workInProgress = returnFiber, error;
			workInProgressRootExitStatus = 1;
			logUncaughtError(root, createCapturedValueAtFiber(thrownValue, root.current));
			workInProgress = null;
			return;
		}
		if (unitOfWork.flags & 32768) {
			if (isHydrating || 1 === suspendedReason) root = !0;
			else if (workInProgressRootIsPrerendering || 0 !== (workInProgressRootRenderLanes & 536870912)) root = !1;
			else if (workInProgressRootDidSkipSuspendedSiblings = root = !0, 2 === suspendedReason || 9 === suspendedReason || 3 === suspendedReason || 6 === suspendedReason) suspendedReason = suspenseHandlerStackCursor.current, null !== suspendedReason && 13 === suspendedReason.tag && (suspendedReason.flags |= 16384);
			unwindUnitOfWork(unitOfWork, root);
		} else completeUnitOfWork(unitOfWork);
	}
	function completeUnitOfWork(unitOfWork) {
		var completedWork = unitOfWork;
		do {
			if (0 !== (completedWork.flags & 32768)) {
				unwindUnitOfWork(completedWork, workInProgressRootDidSkipSuspendedSiblings);
				return;
			}
			unitOfWork = completedWork.return;
			var next = completeWork(completedWork.alternate, completedWork, entangledRenderLanes);
			if (null !== next) {
				workInProgress = next;
				return;
			}
			completedWork = completedWork.sibling;
			if (null !== completedWork) {
				workInProgress = completedWork;
				return;
			}
			workInProgress = completedWork = unitOfWork;
		} while (null !== completedWork);
		0 === workInProgressRootExitStatus && (workInProgressRootExitStatus = 5);
	}
	function unwindUnitOfWork(unitOfWork, skipSiblings) {
		do {
			var next = unwindWork(unitOfWork.alternate, unitOfWork);
			if (null !== next) {
				next.flags &= 32767;
				workInProgress = next;
				return;
			}
			next = unitOfWork.return;
			null !== next && (next.flags |= 32768, next.subtreeFlags = 0, next.deletions = null);
			if (!skipSiblings && (unitOfWork = unitOfWork.sibling, null !== unitOfWork)) {
				workInProgress = unitOfWork;
				return;
			}
			workInProgress = unitOfWork = next;
		} while (null !== unitOfWork);
		workInProgressRootExitStatus = 6;
		workInProgress = null;
	}
	function completeRoot(root, finishedWork, lanes, recoverableErrors, transitions, didIncludeRenderPhaseUpdate, spawnedLane, updatedLanes, suspendedRetryLanes, didSkipSuspendedSiblings, exitStatus, suspendedState) {
		root.cancelPendingCommit = null;
		do
			flushPendingEffects();
		while (0 !== pendingEffectsStatus);
		if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(327));
		if (null !== finishedWork) {
			if (finishedWork === root.current) throw Error(formatProdErrorMessage(177));
			root === workInProgressRoot && (workInProgress = workInProgressRoot = null, workInProgressRootRenderLanes = 0);
			pendingFinishedWork = finishedWork;
			pendingEffectsRoot = root;
			pendingEffectsLanes = lanes;
			pendingPassiveTransitions = transitions;
			pendingRecoverableErrors = recoverableErrors;
			commitRoot(root, finishedWork, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, suspendedState);
		}
	}
	function commitRoot(root, finishedWork, lanes, spawnedLane, updatedLanes, suspendedRetryLanes, suspendedState) {
		var remainingLanes = finishedWork.lanes | finishedWork.childLanes;
		pendingEffectsRemainingLanes = remainingLanes;
		remainingLanes |= concurrentlyUpdatedLanes;
		markRootFinished(root, lanes, remainingLanes, spawnedLane, updatedLanes, suspendedRetryLanes);
		pendingViewTransitionEvents = null;
		(lanes & 335544064) === lanes ? (pendingTransitionTypes = claimQueuedTransitionTypes(root), spawnedLane = 10262) : (pendingTransitionTypes = null, spawnedLane = 10256);
		0 !== (finishedWork.subtreeFlags & spawnedLane) || 0 !== (finishedWork.flags & spawnedLane) ? (root.callbackNode = null, root.callbackPriority = 0, scheduleCallback$1(NormalPriority$1, function() {
			flushPassiveEffects();
			return null;
		})) : (root.callbackNode = null, root.callbackPriority = 0);
		shouldStartViewTransition = !1;
		spawnedLane = 0 !== (finishedWork.flags & 13878);
		if (0 !== (finishedWork.subtreeFlags & 13878) || spawnedLane) {
			spawnedLane = ReactSharedInternals.T;
			ReactSharedInternals.T = null;
			updatedLanes = ReactDOMSharedInternals.p;
			ReactDOMSharedInternals.p = 2;
			suspendedRetryLanes = executionContext;
			executionContext |= 4;
			try {
				commitBeforeMutationEffects(root, finishedWork, lanes);
			} finally {
				executionContext = suspendedRetryLanes, ReactDOMSharedInternals.p = updatedLanes, ReactSharedInternals.T = spawnedLane;
			}
		}
		pendingEffectsStatus = 1;
		shouldStartViewTransition ? pendingViewTransition = startViewTransition(suspendedState, root.containerInfo, pendingTransitionTypes, flushMutationEffects, flushLayoutEffects, flushAfterMutationEffects, flushSpawnedWork, flushPassiveEffects, reportViewTransitionError, null, null) : (flushMutationEffects(), flushLayoutEffects(), flushSpawnedWork());
	}
	function reportViewTransitionError(error) {
		if (0 !== pendingEffectsStatus) (0, pendingEffectsRoot.onRecoverableError)(error, { componentStack: null });
	}
	function flushAfterMutationEffects() {
		3 === pendingEffectsStatus && (pendingEffectsStatus = 0, commitAfterMutationEffectsOnFiber(pendingFinishedWork, pendingEffectsRoot), pendingEffectsStatus = 4);
	}
	function flushMutationEffects() {
		if (1 === pendingEffectsStatus) {
			pendingEffectsStatus = 0;
			var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, lanes = pendingEffectsLanes, rootMutationHasEffect = 0 !== (finishedWork.flags & 13878);
			if (0 !== (finishedWork.subtreeFlags & 13878) || rootMutationHasEffect) {
				rootMutationHasEffect = ReactSharedInternals.T;
				ReactSharedInternals.T = null;
				var previousPriority = ReactDOMSharedInternals.p;
				ReactDOMSharedInternals.p = 2;
				var prevExecutionContext = executionContext;
				executionContext |= 4;
				try {
					inUpdateViewTransition = rootViewTransitionAffected = !1;
					commitMutationEffectsOnFiber(finishedWork, root, lanes);
					lanes = selectionInformation;
					var curFocusedElem = getActiveElementDeep(root.containerInfo), priorFocusedElem = lanes.focusedElem, priorSelectionRange = lanes.selectionRange;
					if (curFocusedElem !== priorFocusedElem && priorFocusedElem && priorFocusedElem.ownerDocument && containsNode(priorFocusedElem.ownerDocument.documentElement, priorFocusedElem)) {
						if (null !== priorSelectionRange && hasSelectionCapabilities(priorFocusedElem)) {
							var start = priorSelectionRange.start, end = priorSelectionRange.end;
							void 0 === end && (end = start);
							if ("selectionStart" in priorFocusedElem) priorFocusedElem.selectionStart = start, priorFocusedElem.selectionEnd = Math.min(end, priorFocusedElem.value.length);
							else {
								var doc = priorFocusedElem.ownerDocument || document, win = doc && doc.defaultView || window;
								if (win.getSelection) {
									var selection = win.getSelection(), length = priorFocusedElem.textContent.length, start$jscomp$0 = Math.min(priorSelectionRange.start, length), end$jscomp$0 = void 0 === priorSelectionRange.end ? start$jscomp$0 : Math.min(priorSelectionRange.end, length);
									!selection.extend && start$jscomp$0 > end$jscomp$0 && (curFocusedElem = end$jscomp$0, end$jscomp$0 = start$jscomp$0, start$jscomp$0 = curFocusedElem);
									var startMarker = getNodeForCharacterOffset(priorFocusedElem, start$jscomp$0), endMarker = getNodeForCharacterOffset(priorFocusedElem, end$jscomp$0);
									if (startMarker && endMarker && (1 !== selection.rangeCount || selection.anchorNode !== startMarker.node || selection.anchorOffset !== startMarker.offset || selection.focusNode !== endMarker.node || selection.focusOffset !== endMarker.offset)) {
										var range = doc.createRange();
										range.setStart(startMarker.node, startMarker.offset);
										selection.removeAllRanges();
										start$jscomp$0 > end$jscomp$0 ? (selection.addRange(range), selection.extend(endMarker.node, endMarker.offset)) : (range.setEnd(endMarker.node, endMarker.offset), selection.addRange(range));
									}
								}
							}
						}
						doc = [];
						for (selection = priorFocusedElem; selection = selection.parentNode;) 1 === selection.nodeType && doc.push({
							element: selection,
							left: selection.scrollLeft,
							top: selection.scrollTop
						});
						"function" === typeof priorFocusedElem.focus && priorFocusedElem.focus();
						for (priorFocusedElem = 0; priorFocusedElem < doc.length; priorFocusedElem++) {
							var info = doc[priorFocusedElem];
							info.element.scrollLeft = info.left;
							info.element.scrollTop = info.top;
						}
					}
					_enabled = !!eventsEnabled;
					selectionInformation = eventsEnabled = null;
				} finally {
					executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootMutationHasEffect;
				}
			}
			root.current = finishedWork;
			pendingEffectsStatus = 2;
		}
	}
	function flushLayoutEffects() {
		if (2 === pendingEffectsStatus) {
			pendingEffectsStatus = 0;
			var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, rootHasLayoutEffect = 0 !== (finishedWork.flags & 8772);
			if (0 !== (finishedWork.subtreeFlags & 8772) || rootHasLayoutEffect) {
				rootHasLayoutEffect = ReactSharedInternals.T;
				ReactSharedInternals.T = null;
				var previousPriority = ReactDOMSharedInternals.p;
				ReactDOMSharedInternals.p = 2;
				var prevExecutionContext = executionContext;
				executionContext |= 4;
				try {
					commitLayoutEffectOnFiber(root, finishedWork.alternate, finishedWork);
				} finally {
					executionContext = prevExecutionContext, ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = rootHasLayoutEffect;
				}
			}
			pendingEffectsStatus = 3;
		}
	}
	function flushSpawnedWork() {
		if (4 === pendingEffectsStatus || 3 === pendingEffectsStatus) {
			pendingEffectsStatus = 0;
			var committedViewTransition = pendingViewTransition;
			pendingViewTransition = null;
			requestPaint();
			var root = pendingEffectsRoot, finishedWork = pendingFinishedWork, lanes = pendingEffectsLanes, recoverableErrors = pendingRecoverableErrors, passiveSubtreeMask = (lanes & 335544064) === lanes ? 10262 : 10256;
			0 !== (finishedWork.subtreeFlags & passiveSubtreeMask) || 0 !== (finishedWork.flags & passiveSubtreeMask) ? pendingEffectsStatus = 5 : (pendingEffectsStatus = 0, pendingFinishedWork = pendingEffectsRoot = null, releaseRootPooledCache(root, root.pendingLanes));
			passiveSubtreeMask = root.pendingLanes;
			0 === passiveSubtreeMask && (legacyErrorBoundariesThatAlreadyFailed = null);
			lanesToEventPriority(lanes);
			finishedWork = finishedWork.stateNode;
			if (injectedHook && "function" === typeof injectedHook.onCommitFiberRoot) try {
				injectedHook.onCommitFiberRoot(rendererID, finishedWork, void 0, 128 === (finishedWork.current.flags & 128));
			} catch (err) {}
			if (null !== recoverableErrors) {
				finishedWork = ReactSharedInternals.T;
				passiveSubtreeMask = ReactDOMSharedInternals.p;
				ReactDOMSharedInternals.p = 2;
				ReactSharedInternals.T = null;
				try {
					for (var onRecoverableError = root.onRecoverableError, i = 0; i < recoverableErrors.length; i++) {
						var recoverableError = recoverableErrors[i];
						onRecoverableError(recoverableError.value, { componentStack: recoverableError.stack });
					}
				} finally {
					ReactSharedInternals.T = finishedWork, ReactDOMSharedInternals.p = passiveSubtreeMask;
				}
			}
			recoverableErrors = pendingViewTransitionEvents;
			onRecoverableError = pendingTransitionTypes;
			pendingTransitionTypes = null;
			if (null !== recoverableErrors && (pendingViewTransitionEvents = null, null === onRecoverableError && (onRecoverableError = []), null !== committedViewTransition)) for (recoverableError = 0; recoverableError < recoverableErrors.length; recoverableError++) finishedWork = (0, recoverableErrors[recoverableError])(onRecoverableError), void 0 !== finishedWork && committedViewTransition.finished.finally(finishedWork);
			0 !== (pendingEffectsLanes & 3) && flushPendingEffects();
			ensureRootIsScheduled(root);
			passiveSubtreeMask = root.pendingLanes;
			0 !== (lanes & 261930) && 0 !== (passiveSubtreeMask & 42) ? root === rootWithNestedUpdates ? nestedUpdateCount++ : (nestedUpdateCount = 0, rootWithNestedUpdates = root) : (nestedUpdateCount = 0, rootWithNestedUpdates = null);
			flushSyncWorkAcrossRoots_impl(0, !1);
		}
	}
	function releaseRootPooledCache(root, remainingLanes) {
		0 === (root.pooledCacheLanes &= remainingLanes) && (remainingLanes = root.pooledCache, null != remainingLanes && (root.pooledCache = null, releaseCache(remainingLanes)));
	}
	function flushPendingEffects() {
		null !== pendingViewTransition && (pendingViewTransition.skipTransition(), pendingViewTransition = null);
		flushMutationEffects();
		flushLayoutEffects();
		flushSpawnedWork();
		return flushPassiveEffects();
	}
	function flushPassiveEffects() {
		if (5 !== pendingEffectsStatus) return !1;
		var root = pendingEffectsRoot, remainingLanes = pendingEffectsRemainingLanes;
		pendingEffectsRemainingLanes = 0;
		var renderPriority = lanesToEventPriority(pendingEffectsLanes), prevTransition = ReactSharedInternals.T, previousPriority = ReactDOMSharedInternals.p;
		try {
			ReactDOMSharedInternals.p = 32 > renderPriority ? 32 : renderPriority;
			ReactSharedInternals.T = null;
			renderPriority = pendingPassiveTransitions;
			pendingPassiveTransitions = null;
			var root$jscomp$0 = pendingEffectsRoot, lanes = pendingEffectsLanes;
			pendingEffectsStatus = 0;
			pendingFinishedWork = pendingEffectsRoot = null;
			pendingEffectsLanes = 0;
			if (0 !== (executionContext & 6)) throw Error(formatProdErrorMessage(331));
			var prevExecutionContext = executionContext;
			executionContext |= 4;
			commitPassiveUnmountOnFiber(root$jscomp$0.current);
			commitPassiveMountOnFiber(root$jscomp$0, root$jscomp$0.current, lanes, renderPriority);
			executionContext = prevExecutionContext;
			flushSyncWorkAcrossRoots_impl(0, !1);
			if (injectedHook && "function" === typeof injectedHook.onPostCommitFiberRoot) try {
				injectedHook.onPostCommitFiberRoot(rendererID, root$jscomp$0);
			} catch (err) {}
			return !0;
		} finally {
			ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition, releaseRootPooledCache(root, remainingLanes);
		}
	}
	function captureCommitPhaseErrorOnRoot(rootFiber, sourceFiber, error) {
		sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
		sourceFiber = createRootErrorUpdate(rootFiber.stateNode, sourceFiber, 2);
		rootFiber = enqueueUpdate(rootFiber, sourceFiber, 2);
		null !== rootFiber && (markRootUpdated$1(rootFiber, 2), ensureRootIsScheduled(rootFiber));
	}
	function captureCommitPhaseError(sourceFiber, nearestMountedAncestor, error) {
		if (3 === sourceFiber.tag) captureCommitPhaseErrorOnRoot(sourceFiber, sourceFiber, error);
		else for (; null !== nearestMountedAncestor;) {
			if (3 === nearestMountedAncestor.tag) {
				captureCommitPhaseErrorOnRoot(nearestMountedAncestor, sourceFiber, error);
				break;
			} else if (1 === nearestMountedAncestor.tag) {
				var instance = nearestMountedAncestor.stateNode;
				if ("function" === typeof nearestMountedAncestor.type.getDerivedStateFromError || "function" === typeof instance.componentDidCatch && (null === legacyErrorBoundariesThatAlreadyFailed || !legacyErrorBoundariesThatAlreadyFailed.has(instance))) {
					sourceFiber = createCapturedValueAtFiber(error, sourceFiber);
					error = createClassErrorUpdate(2);
					instance = enqueueUpdate(nearestMountedAncestor, error, 2);
					null !== instance && (initializeClassErrorUpdate(error, instance, nearestMountedAncestor, sourceFiber), markRootUpdated$1(instance, 2), ensureRootIsScheduled(instance));
					break;
				}
			}
			nearestMountedAncestor = nearestMountedAncestor.return;
		}
	}
	function attachPingListener(root, wakeable, lanes) {
		var pingCache = root.pingCache;
		if (null === pingCache) {
			pingCache = root.pingCache = new PossiblyWeakMap();
			var threadIDs = /* @__PURE__ */ new Set();
			pingCache.set(wakeable, threadIDs);
		} else threadIDs = pingCache.get(wakeable), void 0 === threadIDs && (threadIDs = /* @__PURE__ */ new Set(), pingCache.set(wakeable, threadIDs));
		threadIDs.has(lanes) || (workInProgressRootDidAttachPingListener = !0, threadIDs.add(lanes), root = pingSuspendedRoot.bind(null, root, wakeable, lanes), wakeable.then(root, root));
	}
	function pingSuspendedRoot(root, wakeable, pingedLanes) {
		var pingCache = root.pingCache;
		null !== pingCache && pingCache.delete(wakeable);
		root.pingedLanes |= root.suspendedLanes & pingedLanes;
		root.warmLanes &= ~pingedLanes;
		workInProgressRoot === root && (workInProgressRootRenderLanes & pingedLanes) === pingedLanes && (4 === workInProgressRootExitStatus || 3 === workInProgressRootExitStatus && (workInProgressRootRenderLanes & 62914560) === workInProgressRootRenderLanes && 300 > now() - globalMostRecentFallbackTime ? 0 === (executionContext & 2) ? prepareFreshStack(root, 0) : workInProgressRootPingedLanes |= pingedLanes : workInProgressRootPingedLanes |= pingedLanes, workInProgressSuspendedRetryLanes === workInProgressRootRenderLanes && (workInProgressSuspendedRetryLanes = 0));
		ensureRootIsScheduled(root);
	}
	function retryTimedOutBoundary(boundaryFiber, retryLane) {
		0 === retryLane && (retryLane = claimNextRetryLane());
		boundaryFiber = enqueueConcurrentRenderForLane(boundaryFiber, retryLane);
		null !== boundaryFiber && (markRootUpdated$1(boundaryFiber, retryLane), ensureRootIsScheduled(boundaryFiber));
	}
	function retryDehydratedSuspenseBoundary(boundaryFiber) {
		var suspenseState = boundaryFiber.memoizedState, retryLane = 0;
		null !== suspenseState && (retryLane = suspenseState.retryLane);
		retryTimedOutBoundary(boundaryFiber, retryLane);
	}
	function resolveRetryWakeable(boundaryFiber, wakeable) {
		var retryLane = 0;
		switch (boundaryFiber.tag) {
			case 31:
			case 13:
				var retryCache = boundaryFiber.stateNode;
				var suspenseState = boundaryFiber.memoizedState;
				null !== suspenseState && (retryLane = suspenseState.retryLane);
				break;
			case 19:
				retryCache = boundaryFiber.stateNode;
				break;
			case 22:
				retryCache = boundaryFiber.stateNode._retryCache;
				break;
			default: throw Error(formatProdErrorMessage(314));
		}
		null !== retryCache && retryCache.delete(wakeable);
		retryTimedOutBoundary(boundaryFiber, retryLane);
	}
	function scheduleCallback$1(priorityLevel, callback) {
		return scheduleCallback$3(priorityLevel, callback);
	}
	var firstScheduledRoot = null;
	var lastScheduledRoot = null;
	var didScheduleMicrotask = !1;
	var mightHavePendingSyncWork = !1;
	var isFlushingWork = !1;
	var currentEventTransitionLane = 0;
	function ensureRootIsScheduled(root) {
		root !== lastScheduledRoot && null === root.next && (null === lastScheduledRoot ? firstScheduledRoot = lastScheduledRoot = root : lastScheduledRoot = lastScheduledRoot.next = root);
		mightHavePendingSyncWork = !0;
		didScheduleMicrotask || (didScheduleMicrotask = !0, scheduleImmediateRootScheduleTask());
	}
	function flushSyncWorkAcrossRoots_impl(syncTransitionLanes, onlyLegacy) {
		if (!isFlushingWork && mightHavePendingSyncWork) {
			isFlushingWork = !0;
			do {
				var didPerformSomeWork = !1;
				for (var root$190 = firstScheduledRoot; null !== root$190;) {
					if (!onlyLegacy) if (0 !== syncTransitionLanes) {
						var pendingLanes = root$190.pendingLanes;
						if (0 === pendingLanes) var JSCompiler_inline_result = 0;
						else {
							var suspendedLanes = root$190.suspendedLanes, pingedLanes = root$190.pingedLanes;
							JSCompiler_inline_result = (1 << 31 - clz32(42 | syncTransitionLanes) + 1) - 1;
							JSCompiler_inline_result &= pendingLanes & ~(suspendedLanes & ~pingedLanes);
							JSCompiler_inline_result = JSCompiler_inline_result & 0xc000095 ? JSCompiler_inline_result & 0xc000095 | 1 : JSCompiler_inline_result ? JSCompiler_inline_result | 2 : 0;
						}
						0 !== JSCompiler_inline_result && (didPerformSomeWork = !0, performSyncWorkOnRoot(root$190, JSCompiler_inline_result));
					} else JSCompiler_inline_result = workInProgressRootRenderLanes, JSCompiler_inline_result = getNextLanes(root$190, root$190 === workInProgressRoot ? JSCompiler_inline_result : 0, null !== root$190.cancelPendingCommit || -1 !== root$190.timeoutHandle), 0 === (JSCompiler_inline_result & 3) || checkIfRootIsPrerendering(root$190, JSCompiler_inline_result) || (didPerformSomeWork = !0, performSyncWorkOnRoot(root$190, JSCompiler_inline_result));
					root$190 = root$190.next;
				}
			} while (didPerformSomeWork);
			isFlushingWork = !1;
		}
	}
	function processRootScheduleInImmediateTask() {
		processRootScheduleInMicrotask();
	}
	function processRootScheduleInMicrotask() {
		mightHavePendingSyncWork = didScheduleMicrotask = !1;
		var syncTransitionLanes = 0;
		0 !== currentEventTransitionLane && shouldAttemptEagerTransition() && (syncTransitionLanes = currentEventTransitionLane);
		for (var currentTime = now(), prev = null, root = firstScheduledRoot; null !== root;) {
			var next = root.next, nextLanes = scheduleTaskForRootDuringMicrotask(root, currentTime);
			if (0 === nextLanes) root.next = null, null === prev ? firstScheduledRoot = next : prev.next = next, null === next && (lastScheduledRoot = prev);
			else if (prev = root, 0 !== syncTransitionLanes || 0 !== (nextLanes & 3)) mightHavePendingSyncWork = !0;
			root = next;
		}
		0 !== pendingEffectsStatus && 5 !== pendingEffectsStatus || flushSyncWorkAcrossRoots_impl(syncTransitionLanes, !1);
		0 !== currentEventTransitionLane && (currentEventTransitionLane = 0);
	}
	function scheduleTaskForRootDuringMicrotask(root, currentTime) {
		for (var suspendedLanes = root.suspendedLanes, pingedLanes = root.pingedLanes, expirationTimes = root.expirationTimes, lanes = root.pendingLanes & -62914561; 0 < lanes;) {
			var index$5 = 31 - clz32(lanes), lane = 1 << index$5, expirationTime = expirationTimes[index$5];
			if (-1 === expirationTime) {
				if (0 === (lane & suspendedLanes) || 0 !== (lane & pingedLanes)) expirationTimes[index$5] = computeExpirationTime(lane, currentTime);
			} else expirationTime <= currentTime && (root.expiredLanes |= lane);
			lanes &= ~lane;
		}
		currentTime = workInProgressRoot;
		suspendedLanes = workInProgressRootRenderLanes;
		suspendedLanes = getNextLanes(root, root === currentTime ? suspendedLanes : 0, null !== root.cancelPendingCommit || -1 !== root.timeoutHandle);
		pingedLanes = root.callbackNode;
		if (0 === suspendedLanes || root === currentTime && (2 === workInProgressSuspendedReason || 9 === workInProgressSuspendedReason) || null !== root.cancelPendingCommit) return null !== pingedLanes && null !== pingedLanes && cancelCallback$1(pingedLanes), root.callbackNode = null, root.callbackPriority = 0;
		if (0 === (suspendedLanes & 3) || checkIfRootIsPrerendering(root, suspendedLanes)) {
			currentTime = suspendedLanes & -suspendedLanes;
			if (currentTime === root.callbackPriority) return currentTime;
			null !== pingedLanes && cancelCallback$1(pingedLanes);
			switch (lanesToEventPriority(suspendedLanes)) {
				case 2:
				case 8:
					suspendedLanes = UserBlockingPriority;
					break;
				case 32:
					suspendedLanes = NormalPriority$1;
					break;
				case 268435456:
					suspendedLanes = IdlePriority;
					break;
				default: suspendedLanes = NormalPriority$1;
			}
			pingedLanes = performWorkOnRootViaSchedulerTask.bind(null, root);
			suspendedLanes = scheduleCallback$3(suspendedLanes, pingedLanes);
			root.callbackPriority = currentTime;
			root.callbackNode = suspendedLanes;
			return currentTime;
		}
		null !== pingedLanes && null !== pingedLanes && cancelCallback$1(pingedLanes);
		root.callbackPriority = 2;
		root.callbackNode = null;
		return 2;
	}
	function performWorkOnRootViaSchedulerTask(root, didTimeout) {
		if (0 !== pendingEffectsStatus && 5 !== pendingEffectsStatus) return root.callbackNode = null, root.callbackPriority = 0, null;
		var originalCallbackNode = root.callbackNode;
		if (flushPendingEffects() && root.callbackNode !== originalCallbackNode) return null;
		var workInProgressRootRenderLanes$jscomp$0 = workInProgressRootRenderLanes;
		workInProgressRootRenderLanes$jscomp$0 = getNextLanes(root, root === workInProgressRoot ? workInProgressRootRenderLanes$jscomp$0 : 0, null !== root.cancelPendingCommit || -1 !== root.timeoutHandle);
		if (0 === workInProgressRootRenderLanes$jscomp$0) return null;
		performWorkOnRoot(root, workInProgressRootRenderLanes$jscomp$0, didTimeout);
		scheduleTaskForRootDuringMicrotask(root, now());
		return null != root.callbackNode && root.callbackNode === originalCallbackNode ? performWorkOnRootViaSchedulerTask.bind(null, root) : null;
	}
	function performSyncWorkOnRoot(root, lanes) {
		if (flushPendingEffects()) return null;
		performWorkOnRoot(root, lanes, !0);
	}
	function scheduleImmediateRootScheduleTask() {
		scheduleMicrotask(function() {
			0 !== (executionContext & 6) ? scheduleCallback$3(ImmediatePriority, processRootScheduleInImmediateTask) : processRootScheduleInMicrotask();
		});
	}
	function requestTransitionLane() {
		if (0 === currentEventTransitionLane) {
			var actionScopeLane = currentEntangledLane;
			0 === actionScopeLane && (actionScopeLane = nextTransitionUpdateLane, nextTransitionUpdateLane <<= 1, 0 === (nextTransitionUpdateLane & 261888) && (nextTransitionUpdateLane = 256));
			currentEventTransitionLane = actionScopeLane;
		}
		return currentEventTransitionLane;
	}
	function coerceFormActionProp(actionProp) {
		return null == actionProp || "symbol" === typeof actionProp || "boolean" === typeof actionProp ? null : "function" === typeof actionProp ? actionProp : sanitizeURL(actionProp);
	}
	function extractEvents$1(dispatchQueue, domEventName, maybeTargetInst, nativeEvent, nativeEventTarget) {
		if ("submit" === domEventName && maybeTargetInst && maybeTargetInst.stateNode === nativeEventTarget) {
			var action = coerceFormActionProp((nativeEventTarget[internalPropsKey] || null).action), submitter = nativeEvent.submitter;
			submitter && (domEventName = (domEventName = submitter[internalPropsKey] || null) ? coerceFormActionProp(domEventName.formAction) : submitter.getAttribute("formAction"), null !== domEventName && (action = domEventName, submitter = null));
			var event = new SyntheticEvent("action", "action", null, nativeEvent, nativeEventTarget);
			dispatchQueue.push({
				event,
				listeners: [{
					instance: null,
					listener: function() {
						if (nativeEvent.defaultPrevented) {
							if (0 !== currentEventTransitionLane) {
								var formData = new FormData(nativeEventTarget, submitter);
								startHostTransition(maybeTargetInst, {
									pending: !0,
									data: formData,
									method: nativeEventTarget.method,
									action
								}, null, formData);
							}
						} else "function" === typeof action && (event.preventDefault(), formData = new FormData(nativeEventTarget, submitter), startHostTransition(maybeTargetInst, {
							pending: !0,
							data: formData,
							method: nativeEventTarget.method,
							action
						}, action, formData));
					},
					currentTarget: nativeEventTarget
				}]
			});
		}
	}
	for (var i$jscomp$inline_1667 = 0; i$jscomp$inline_1667 < simpleEventPluginEvents.length; i$jscomp$inline_1667++) {
		var eventName$jscomp$inline_1668 = simpleEventPluginEvents[i$jscomp$inline_1667];
		registerSimpleEvent(eventName$jscomp$inline_1668.toLowerCase(), "on" + (eventName$jscomp$inline_1668[0].toUpperCase() + eventName$jscomp$inline_1668.slice(1)));
	}
	registerSimpleEvent(ANIMATION_END, "onAnimationEnd");
	registerSimpleEvent(ANIMATION_ITERATION, "onAnimationIteration");
	registerSimpleEvent(ANIMATION_START, "onAnimationStart");
	registerSimpleEvent("dblclick", "onDoubleClick");
	registerSimpleEvent("focusin", "onFocus");
	registerSimpleEvent("focusout", "onBlur");
	registerSimpleEvent(TRANSITION_RUN, "onTransitionRun");
	registerSimpleEvent(TRANSITION_START, "onTransitionStart");
	registerSimpleEvent(TRANSITION_CANCEL, "onTransitionCancel");
	registerSimpleEvent(TRANSITION_END, "onTransitionEnd");
	registerDirectEvent("onMouseEnter", ["mouseout", "mouseover"]);
	registerDirectEvent("onMouseLeave", ["mouseout", "mouseover"]);
	registerDirectEvent("onPointerEnter", ["pointerout", "pointerover"]);
	registerDirectEvent("onPointerLeave", ["pointerout", "pointerover"]);
	registerTwoPhaseEvent("onChange", "change click focusin focusout input keydown keyup selectionchange".split(" "));
	registerTwoPhaseEvent("onSelect", "focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" "));
	registerTwoPhaseEvent("onBeforeInput", [
		"compositionend",
		"keypress",
		"textInput",
		"paste"
	]);
	registerTwoPhaseEvent("onCompositionEnd", "compositionend focusout keydown keypress keyup mousedown".split(" "));
	registerTwoPhaseEvent("onCompositionStart", "compositionstart focusout keydown keypress keyup mousedown".split(" "));
	registerTwoPhaseEvent("onCompositionUpdate", "compositionupdate focusout keydown keypress keyup mousedown".split(" "));
	var mediaEventTypes = "abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" ");
	var nonDelegatedEvents = new Set("beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(mediaEventTypes));
	function processDispatchQueue(dispatchQueue, eventSystemFlags) {
		eventSystemFlags = 0 !== (eventSystemFlags & 4);
		for (var i = 0; i < dispatchQueue.length; i++) {
			var _dispatchQueue$i = dispatchQueue[i], event = _dispatchQueue$i.event;
			_dispatchQueue$i = _dispatchQueue$i.listeners;
			a: {
				var previousInstance = void 0;
				if (eventSystemFlags) for (var i$jscomp$0 = _dispatchQueue$i.length - 1; 0 <= i$jscomp$0; i$jscomp$0--) {
					var _dispatchListeners$i = _dispatchQueue$i[i$jscomp$0], instance = _dispatchListeners$i.instance, currentTarget = _dispatchListeners$i.currentTarget;
					_dispatchListeners$i = _dispatchListeners$i.listener;
					if (instance !== previousInstance && event.isPropagationStopped()) break a;
					previousInstance = _dispatchListeners$i;
					event.currentTarget = currentTarget;
					try {
						previousInstance(event);
					} catch (error) {
						reportGlobalError(error);
					}
					event.currentTarget = null;
					previousInstance = instance;
				}
				else for (i$jscomp$0 = 0; i$jscomp$0 < _dispatchQueue$i.length; i$jscomp$0++) {
					_dispatchListeners$i = _dispatchQueue$i[i$jscomp$0];
					instance = _dispatchListeners$i.instance;
					currentTarget = _dispatchListeners$i.currentTarget;
					_dispatchListeners$i = _dispatchListeners$i.listener;
					if (instance !== previousInstance && event.isPropagationStopped()) break a;
					previousInstance = _dispatchListeners$i;
					event.currentTarget = currentTarget;
					try {
						previousInstance(event);
					} catch (error) {
						reportGlobalError(error);
					}
					event.currentTarget = null;
					previousInstance = instance;
				}
			}
		}
	}
	function listenToNonDelegatedEvent(domEventName, targetElement) {
		var JSCompiler_inline_result = targetElement[internalEventHandlersKey];
		void 0 === JSCompiler_inline_result && (JSCompiler_inline_result = targetElement[internalEventHandlersKey] = /* @__PURE__ */ new Set());
		var listenerSetKey = domEventName + "__bubble";
		JSCompiler_inline_result.has(listenerSetKey) || (addTrappedEventListener(targetElement, domEventName, 2, !1), JSCompiler_inline_result.add(listenerSetKey));
	}
	function listenToNativeEvent(domEventName, isCapturePhaseListener, target) {
		var eventSystemFlags = 0;
		isCapturePhaseListener && (eventSystemFlags |= 4);
		addTrappedEventListener(target, domEventName, eventSystemFlags, isCapturePhaseListener);
	}
	var listeningMarker = "_reactListening" + Math.random().toString(36).slice(2);
	function listenToAllSupportedEvents(rootContainerElement) {
		if (!rootContainerElement[listeningMarker]) {
			rootContainerElement[listeningMarker] = !0;
			allNativeEvents.forEach(function(domEventName) {
				"selectionchange" !== domEventName && (nonDelegatedEvents.has(domEventName) || listenToNativeEvent(domEventName, !1, rootContainerElement), listenToNativeEvent(domEventName, !0, rootContainerElement));
			});
			var ownerDocument = 9 === rootContainerElement.nodeType ? rootContainerElement : rootContainerElement.ownerDocument;
			null === ownerDocument || ownerDocument[listeningMarker] || (ownerDocument[listeningMarker] = !0, listenToNativeEvent("selectionchange", !1, ownerDocument));
		}
	}
	function addTrappedEventListener(targetContainer, domEventName, eventSystemFlags, isCapturePhaseListener) {
		switch (getEventPriority(domEventName)) {
			case 2:
				var listenerWrapper = dispatchDiscreteEvent;
				break;
			case 8:
				listenerWrapper = dispatchContinuousEvent;
				break;
			default: listenerWrapper = dispatchEvent;
		}
		eventSystemFlags = listenerWrapper.bind(null, domEventName, eventSystemFlags, targetContainer);
		listenerWrapper = void 0;
		!passiveBrowserEventsSupported || "touchstart" !== domEventName && "touchmove" !== domEventName && "wheel" !== domEventName || (listenerWrapper = !0);
		isCapturePhaseListener ? void 0 !== listenerWrapper ? targetContainer.addEventListener(domEventName, eventSystemFlags, {
			capture: !0,
			passive: listenerWrapper
		}) : targetContainer.addEventListener(domEventName, eventSystemFlags, !0) : void 0 !== listenerWrapper ? targetContainer.addEventListener(domEventName, eventSystemFlags, { passive: listenerWrapper }) : targetContainer.addEventListener(domEventName, eventSystemFlags, !1);
	}
	function dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, targetInst$jscomp$0, targetContainer) {
		var ancestorInst = targetInst$jscomp$0;
		if (0 === (eventSystemFlags & 1) && 0 === (eventSystemFlags & 2) && null !== targetInst$jscomp$0) a: for (;;) {
			if (null === targetInst$jscomp$0) return;
			var nodeTag = targetInst$jscomp$0.tag;
			if (3 === nodeTag || 4 === nodeTag) {
				var container = targetInst$jscomp$0.stateNode.containerInfo;
				if (container === targetContainer) break;
				if (4 === nodeTag) for (nodeTag = targetInst$jscomp$0.return; null !== nodeTag;) {
					var grandTag = nodeTag.tag;
					if ((3 === grandTag || 4 === grandTag) && nodeTag.stateNode.containerInfo === targetContainer) return;
					nodeTag = nodeTag.return;
				}
				for (; null !== container;) {
					nodeTag = getClosestInstanceFromNode(container);
					if (null === nodeTag) return;
					grandTag = nodeTag.tag;
					if (5 === grandTag || 6 === grandTag || 26 === grandTag || 27 === grandTag) {
						targetInst$jscomp$0 = ancestorInst = nodeTag;
						continue a;
					}
					container = container.parentNode;
				}
			}
			targetInst$jscomp$0 = targetInst$jscomp$0.return;
		}
		batchedUpdates$1(function() {
			var targetInst = ancestorInst, nativeEventTarget = getEventTarget(nativeEvent), dispatchQueue = [];
			a: {
				var reactName = topLevelEventsToReactNames.get(domEventName);
				if (void 0 !== reactName) {
					var SyntheticEventCtor = SyntheticEvent, reactEventType = domEventName;
					switch (domEventName) {
						case "keypress": if (0 === getEventCharCode(nativeEvent)) break a;
						case "keydown":
						case "keyup":
							SyntheticEventCtor = SyntheticKeyboardEvent;
							break;
						case "focusin":
							reactEventType = "focus";
							SyntheticEventCtor = SyntheticFocusEvent;
							break;
						case "focusout":
							reactEventType = "blur";
							SyntheticEventCtor = SyntheticFocusEvent;
							break;
						case "beforeblur":
						case "afterblur":
							SyntheticEventCtor = SyntheticFocusEvent;
							break;
						case "click": if (2 === nativeEvent.button) break a;
						case "auxclick":
						case "dblclick":
						case "mousedown":
						case "mousemove":
						case "mouseup":
						case "mouseout":
						case "mouseover":
						case "contextmenu":
							SyntheticEventCtor = SyntheticMouseEvent;
							break;
						case "drag":
						case "dragend":
						case "dragenter":
						case "dragexit":
						case "dragleave":
						case "dragover":
						case "dragstart":
						case "drop":
							SyntheticEventCtor = SyntheticDragEvent;
							break;
						case "touchcancel":
						case "touchend":
						case "touchmove":
						case "touchstart":
							SyntheticEventCtor = SyntheticTouchEvent;
							break;
						case ANIMATION_END:
						case ANIMATION_ITERATION:
						case ANIMATION_START:
							SyntheticEventCtor = SyntheticAnimationEvent;
							break;
						case TRANSITION_END:
							SyntheticEventCtor = SyntheticTransitionEvent;
							break;
						case "scroll":
						case "scrollend":
							SyntheticEventCtor = SyntheticUIEvent;
							break;
						case "wheel":
							SyntheticEventCtor = SyntheticWheelEvent;
							break;
						case "copy":
						case "cut":
						case "paste":
							SyntheticEventCtor = SyntheticClipboardEvent;
							break;
						case "gotpointercapture":
						case "lostpointercapture":
						case "pointercancel":
						case "pointerdown":
						case "pointermove":
						case "pointerout":
						case "pointerover":
						case "pointerup":
							SyntheticEventCtor = SyntheticPointerEvent;
							break;
						case "submit":
							SyntheticEventCtor = SyntheticSubmitEvent;
							break;
						case "toggle":
						case "beforetoggle": SyntheticEventCtor = SyntheticToggleEvent;
					}
					var inCapturePhase = 0 !== (eventSystemFlags & 4), accumulateTargetOnly = !inCapturePhase && ("scroll" === domEventName || "scrollend" === domEventName), reactEventName = inCapturePhase ? null !== reactName ? reactName + "Capture" : null : reactName;
					inCapturePhase = [];
					for (var instance = targetInst, lastHostComponent; null !== instance;) {
						var _instance = instance;
						lastHostComponent = _instance.stateNode;
						_instance = _instance.tag;
						5 !== _instance && 26 !== _instance && 27 !== _instance || null === lastHostComponent || null === reactEventName || (_instance = getListener(instance, reactEventName), null != _instance && inCapturePhase.push(createDispatchListener(instance, _instance, lastHostComponent)));
						if (accumulateTargetOnly) break;
						instance = instance.return;
					}
					0 < inCapturePhase.length && (reactName = new SyntheticEventCtor(reactName, reactEventType, null, nativeEvent, nativeEventTarget), dispatchQueue.push({
						event: reactName,
						listeners: inCapturePhase
					}));
				}
			}
			if (0 === (eventSystemFlags & 7)) {
				a: {
					SyntheticEventCtor = "mouseover" === domEventName || "pointerover" === domEventName;
					reactName = "mouseout" === domEventName || "pointerout" === domEventName;
					if (SyntheticEventCtor && nativeEvent !== currentReplayingEvent && (reactEventType = nativeEvent.relatedTarget || nativeEvent.fromElement) && (getClosestInstanceFromNode(reactEventType) || reactEventType[internalContainerInstanceKey])) break a;
					if (reactName || SyntheticEventCtor) {
						reactEventType = nativeEventTarget.window === nativeEventTarget ? nativeEventTarget : (SyntheticEventCtor = nativeEventTarget.ownerDocument) ? SyntheticEventCtor.defaultView || SyntheticEventCtor.parentWindow : window;
						if (reactName) {
							if (SyntheticEventCtor = nativeEvent.relatedTarget || nativeEvent.toElement, reactName = targetInst, SyntheticEventCtor = SyntheticEventCtor ? getClosestInstanceFromNode(SyntheticEventCtor) : null, null !== SyntheticEventCtor && (accumulateTargetOnly = getNearestMountedFiber(SyntheticEventCtor), inCapturePhase = SyntheticEventCtor.tag, SyntheticEventCtor !== accumulateTargetOnly || 5 !== inCapturePhase && 27 !== inCapturePhase && 6 !== inCapturePhase)) SyntheticEventCtor = null;
						} else reactName = null, SyntheticEventCtor = targetInst;
						if (reactName !== SyntheticEventCtor) {
							inCapturePhase = SyntheticMouseEvent;
							_instance = "onMouseLeave";
							reactEventName = "onMouseEnter";
							instance = "mouse";
							if ("pointerout" === domEventName || "pointerover" === domEventName) inCapturePhase = SyntheticPointerEvent, _instance = "onPointerLeave", reactEventName = "onPointerEnter", instance = "pointer";
							accumulateTargetOnly = null == reactName ? reactEventType : getNodeFromInstance(reactName);
							lastHostComponent = null == SyntheticEventCtor ? reactEventType : getNodeFromInstance(SyntheticEventCtor);
							reactEventType = new inCapturePhase(_instance, instance + "leave", reactName, nativeEvent, nativeEventTarget);
							reactEventType.target = accumulateTargetOnly;
							reactEventType.relatedTarget = lastHostComponent;
							_instance = null;
							getClosestInstanceFromNode(nativeEventTarget) === targetInst && (inCapturePhase = new inCapturePhase(reactEventName, instance + "enter", SyntheticEventCtor, nativeEvent, nativeEventTarget), inCapturePhase.target = lastHostComponent, inCapturePhase.relatedTarget = accumulateTargetOnly, _instance = inCapturePhase);
							accumulateTargetOnly = _instance;
							inCapturePhase = reactName && SyntheticEventCtor ? getLowestCommonAncestor(reactName, SyntheticEventCtor, getParent) : null;
							null !== reactName && accumulateEnterLeaveListenersForEvent(dispatchQueue, reactEventType, reactName, inCapturePhase, !1);
							null !== SyntheticEventCtor && null !== accumulateTargetOnly && accumulateEnterLeaveListenersForEvent(dispatchQueue, accumulateTargetOnly, SyntheticEventCtor, inCapturePhase, !0);
						}
					}
				}
				a: {
					reactName = targetInst ? getNodeFromInstance(targetInst) : window;
					SyntheticEventCtor = reactName.nodeName && reactName.nodeName.toLowerCase();
					if ("select" === SyntheticEventCtor || "input" === SyntheticEventCtor && "file" === reactName.type) var getTargetInstFunc = getTargetInstForChangeEvent;
					else if (isTextInputElement(reactName)) if (isInputEventSupported) getTargetInstFunc = getTargetInstForInputOrChangeEvent;
					else {
						getTargetInstFunc = getTargetInstForInputEventPolyfill;
						var handleEventFunc = handleEventsForInputEventPolyfill;
					}
					else SyntheticEventCtor = reactName.nodeName, !SyntheticEventCtor || "input" !== SyntheticEventCtor.toLowerCase() || "checkbox" !== reactName.type && "radio" !== reactName.type ? targetInst && isCustomElement(targetInst.elementType) && (getTargetInstFunc = getTargetInstForChangeEvent) : getTargetInstFunc = getTargetInstForClickEvent;
					if (getTargetInstFunc && (getTargetInstFunc = getTargetInstFunc(domEventName, targetInst))) {
						createAndAccumulateChangeEvent(dispatchQueue, getTargetInstFunc, nativeEvent, nativeEventTarget);
						break a;
					}
					handleEventFunc && handleEventFunc(domEventName, reactName, targetInst);
				}
				handleEventFunc = targetInst ? getNodeFromInstance(targetInst) : window;
				switch (domEventName) {
					case "focusin":
						if (isTextInputElement(handleEventFunc) || "true" === handleEventFunc.contentEditable) activeElement = handleEventFunc, activeElementInst = targetInst, lastSelection = null;
						break;
					case "focusout":
						lastSelection = activeElementInst = activeElement = null;
						break;
					case "mousedown":
						mouseDown = !0;
						break;
					case "contextmenu":
					case "mouseup":
					case "dragend":
						mouseDown = !1;
						constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
						break;
					case "selectionchange": if (skipSelectionChangeEvent) break;
					case "keydown":
					case "keyup": constructSelectEvent(dispatchQueue, nativeEvent, nativeEventTarget);
				}
				var fallbackData;
				if (canUseCompositionEvent) b: {
					switch (domEventName) {
						case "compositionstart":
							var eventType = "onCompositionStart";
							break b;
						case "compositionend":
							eventType = "onCompositionEnd";
							break b;
						case "compositionupdate":
							eventType = "onCompositionUpdate";
							break b;
					}
					eventType = void 0;
				}
				else isComposing ? isFallbackCompositionEnd(domEventName, nativeEvent) && (eventType = "onCompositionEnd") : "keydown" === domEventName && 229 === nativeEvent.keyCode && (eventType = "onCompositionStart");
				eventType && (useFallbackCompositionData && "ko" !== nativeEvent.locale && (isComposing || "onCompositionStart" !== eventType ? "onCompositionEnd" === eventType && isComposing && (fallbackData = getData()) : (root = nativeEventTarget, startText = "value" in root ? root.value : root.textContent, isComposing = !0)), handleEventFunc = accumulateTwoPhaseListeners(targetInst, eventType), 0 < handleEventFunc.length && (eventType = new SyntheticCompositionEvent(eventType, domEventName, null, nativeEvent, nativeEventTarget), dispatchQueue.push({
					event: eventType,
					listeners: handleEventFunc
				}), fallbackData ? eventType.data = fallbackData : (fallbackData = getDataFromCustomEvent(nativeEvent), null !== fallbackData && (eventType.data = fallbackData))));
				if (fallbackData = canUseTextInputEvent ? getNativeBeforeInputChars(domEventName, nativeEvent) : getFallbackBeforeInputChars(domEventName, nativeEvent)) eventType = accumulateTwoPhaseListeners(targetInst, "onBeforeInput"), 0 < eventType.length && (handleEventFunc = new SyntheticCompositionEvent("onBeforeInput", "beforeinput", null, nativeEvent, nativeEventTarget), dispatchQueue.push({
					event: handleEventFunc,
					listeners: eventType
				}), handleEventFunc.data = fallbackData);
				extractEvents$1(dispatchQueue, domEventName, targetInst, nativeEvent, nativeEventTarget);
			}
			processDispatchQueue(dispatchQueue, eventSystemFlags);
		});
	}
	function createDispatchListener(instance, listener, currentTarget) {
		return {
			instance,
			listener,
			currentTarget
		};
	}
	function accumulateTwoPhaseListeners(targetFiber, reactName) {
		for (var captureName = reactName + "Capture", listeners = []; null !== targetFiber;) {
			var _instance2 = targetFiber, stateNode = _instance2.stateNode;
			_instance2 = _instance2.tag;
			5 !== _instance2 && 26 !== _instance2 && 27 !== _instance2 || null === stateNode || (_instance2 = getListener(targetFiber, captureName), null != _instance2 && listeners.unshift(createDispatchListener(targetFiber, _instance2, stateNode)), _instance2 = getListener(targetFiber, reactName), null != _instance2 && listeners.push(createDispatchListener(targetFiber, _instance2, stateNode)));
			if (3 === targetFiber.tag) return listeners;
			targetFiber = targetFiber.return;
		}
		return [];
	}
	function getParent(inst) {
		if (null === inst) return null;
		do
			inst = inst.return;
		while (inst && 5 !== inst.tag && 27 !== inst.tag);
		return inst ? inst : null;
	}
	function accumulateEnterLeaveListenersForEvent(dispatchQueue, event, target, common, inCapturePhase) {
		for (var registrationName = event._reactName, listeners = []; null !== target && target !== common;) {
			var _instance3 = target, alternate = _instance3.alternate, stateNode = _instance3.stateNode;
			_instance3 = _instance3.tag;
			if (null !== alternate && alternate === common) break;
			5 !== _instance3 && 26 !== _instance3 && 27 !== _instance3 || null === stateNode || (alternate = stateNode, inCapturePhase ? (stateNode = getListener(target, registrationName), null != stateNode && listeners.unshift(createDispatchListener(target, stateNode, alternate))) : inCapturePhase || (stateNode = getListener(target, registrationName), null != stateNode && listeners.push(createDispatchListener(target, stateNode, alternate))));
			target = target.return;
		}
		0 !== listeners.length && dispatchQueue.push({
			event,
			listeners
		});
	}
	var NORMALIZE_NEWLINES_REGEX = /\r\n?/g;
	var NORMALIZE_NULL_AND_REPLACEMENT_REGEX = /\u0000|\uFFFD/g;
	function normalizeMarkupForTextOrAttribute(markup) {
		return ("string" === typeof markup ? markup : "" + markup).replace(NORMALIZE_NEWLINES_REGEX, "\n").replace(NORMALIZE_NULL_AND_REPLACEMENT_REGEX, "");
	}
	function checkForUnmatchedText(serverText, clientText) {
		clientText = normalizeMarkupForTextOrAttribute(clientText);
		return normalizeMarkupForTextOrAttribute(serverText) === clientText ? !0 : !1;
	}
	function setProp(domElement, tag, key, value, props, prevValue) {
		switch (key) {
			case "children":
				if ("string" === typeof value) "body" === tag || "textarea" === tag && "" === value || setTextContent(domElement, value);
				else if ("number" === typeof value || "bigint" === typeof value) "body" !== tag && setTextContent(domElement, "" + value);
				else return;
				break;
			case "className":
				setValueForKnownAttribute(domElement, "class", value);
				break;
			case "tabIndex":
				setValueForKnownAttribute(domElement, "tabindex", value);
				break;
			case "dir":
			case "role":
			case "viewBox":
			case "width":
			case "height":
				setValueForKnownAttribute(domElement, key, value);
				break;
			case "style":
				setValueForStyles(domElement, value, prevValue);
				return;
			case "data": if ("object" !== tag) {
				setValueForKnownAttribute(domElement, "data", value);
				break;
			}
			case "src":
			case "href":
				if ("" === value && ("a" !== tag || "href" !== key)) {
					domElement.removeAttribute(key);
					break;
				}
				if (null == value || "function" === typeof value || "symbol" === typeof value || "boolean" === typeof value) {
					domElement.removeAttribute(key);
					break;
				}
				value = sanitizeURL(value);
				domElement.setAttribute(key, value);
				break;
			case "action":
			case "formAction":
				if ("function" === typeof value) {
					domElement.setAttribute(key, "javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')");
					break;
				} else "function" === typeof prevValue && ("formAction" === key ? ("input" !== tag && setProp(domElement, tag, "name", props.name, props, null), setProp(domElement, tag, "formEncType", props.formEncType, props, null), setProp(domElement, tag, "formMethod", props.formMethod, props, null), setProp(domElement, tag, "formTarget", props.formTarget, props, null)) : (setProp(domElement, tag, "encType", props.encType, props, null), setProp(domElement, tag, "method", props.method, props, null), setProp(domElement, tag, "target", props.target, props, null)));
				if (null == value || "symbol" === typeof value || "boolean" === typeof value) {
					domElement.removeAttribute(key);
					break;
				}
				value = sanitizeURL(value);
				domElement.setAttribute(key, value);
				break;
			case "onClick":
				null != value && (domElement.onclick = noop$1);
				return;
			case "onScroll":
				null != value && listenToNonDelegatedEvent("scroll", domElement);
				return;
			case "onScrollEnd":
				null != value && listenToNonDelegatedEvent("scrollend", domElement);
				return;
			case "dangerouslySetInnerHTML":
				if (null != value) {
					if ("object" !== typeof value || !("__html" in value)) throw Error(formatProdErrorMessage(61));
					key = value.__html;
					if (null != key) {
						if (null != props.children) throw Error(formatProdErrorMessage(60));
						(null != prevValue ? prevValue.__html : void 0) !== key && (domElement.innerHTML = key);
					}
				}
				break;
			case "multiple":
				domElement.multiple = value && "function" !== typeof value && "symbol" !== typeof value;
				break;
			case "muted":
				domElement.muted = value && "function" !== typeof value && "symbol" !== typeof value;
				break;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "defaultValue":
			case "defaultChecked":
			case "innerHTML":
			case "ref": break;
			case "autoFocus": break;
			case "xlinkHref":
				if (null == value || "function" === typeof value || "boolean" === typeof value || "symbol" === typeof value) {
					domElement.removeAttribute("xlink:href");
					break;
				}
				key = sanitizeURL(value);
				domElement.setAttributeNS("http://www.w3.org/1999/xlink", "xlink:href", key);
				break;
			case "contentEditable":
			case "spellCheck":
			case "draggable":
			case "value":
			case "autoReverse":
			case "externalResourcesRequired":
			case "focusable":
			case "preserveAlpha":
				null != value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
				break;
			case "inert":
			case "allowFullScreen":
			case "async":
			case "autoPlay":
			case "controls":
			case "credentialless":
			case "default":
			case "defer":
			case "disabled":
			case "disablePictureInPicture":
			case "disableRemotePlayback":
			case "formNoValidate":
			case "hidden":
			case "loop":
			case "noModule":
			case "noValidate":
			case "open":
			case "playsInline":
			case "readOnly":
			case "required":
			case "reversed":
			case "scoped":
			case "seamless":
			case "itemScope":
				value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, "") : domElement.removeAttribute(key);
				break;
			case "capture":
			case "download":
				!0 === value ? domElement.setAttribute(key, "") : !1 !== value && null != value && "function" !== typeof value && "symbol" !== typeof value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
				break;
			case "cols":
			case "rows":
			case "size":
			case "span":
				null != value && "function" !== typeof value && "symbol" !== typeof value && !isNaN(value) && 1 <= value ? domElement.setAttribute(key, value) : domElement.removeAttribute(key);
				break;
			case "rowSpan":
			case "start":
				null == value || "function" === typeof value || "symbol" === typeof value || isNaN(value) ? domElement.removeAttribute(key) : domElement.setAttribute(key, value);
				break;
			case "popover":
				listenToNonDelegatedEvent("beforetoggle", domElement);
				listenToNonDelegatedEvent("toggle", domElement);
				setValueForAttribute(domElement, "popover", value);
				break;
			case "xlinkActuate":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:actuate", value);
				break;
			case "xlinkArcrole":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:arcrole", value);
				break;
			case "xlinkRole":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:role", value);
				break;
			case "xlinkShow":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:show", value);
				break;
			case "xlinkTitle":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:title", value);
				break;
			case "xlinkType":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/1999/xlink", "xlink:type", value);
				break;
			case "xmlBase":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:base", value);
				break;
			case "xmlLang":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:lang", value);
				break;
			case "xmlSpace":
				setValueForNamespacedAttribute(domElement, "http://www.w3.org/XML/1998/namespace", "xml:space", value);
				break;
			case "is":
				setValueForAttribute(domElement, "is", value);
				break;
			case "innerText":
			case "textContent": return;
			default: if (!(2 < key.length) || "o" !== key[0] && "O" !== key[0] || "n" !== key[1] && "N" !== key[1]) key = aliases.get(key) || key, setValueForAttribute(domElement, key, value);
			else return;
		}
		viewTransitionMutationContext = !0;
	}
	function setPropOnCustomElement(domElement, tag, key, value, props, prevValue) {
		switch (key) {
			case "style":
				setValueForStyles(domElement, value, prevValue);
				return;
			case "dangerouslySetInnerHTML":
				if (null != value) {
					if ("object" !== typeof value || !("__html" in value)) throw Error(formatProdErrorMessage(61));
					key = value.__html;
					if (null != key) {
						if (null != props.children) throw Error(formatProdErrorMessage(60));
						(null != prevValue ? prevValue.__html : void 0) !== key && (domElement.innerHTML = key);
					}
				}
				break;
			case "children":
				if ("string" === typeof value) setTextContent(domElement, value);
				else if ("number" === typeof value || "bigint" === typeof value) setTextContent(domElement, "" + value);
				else return;
				break;
			case "onScroll":
				null != value && listenToNonDelegatedEvent("scroll", domElement);
				return;
			case "onScrollEnd":
				null != value && listenToNonDelegatedEvent("scrollend", domElement);
				return;
			case "onClick":
				null != value && (domElement.onclick = noop$1);
				return;
			case "suppressContentEditableWarning":
			case "suppressHydrationWarning":
			case "innerHTML":
			case "ref": return;
			case "innerText":
			case "textContent": return;
			default:
				if (!registrationNameDependencies.hasOwnProperty(key)) a: {
					if ("o" === key[0] && "n" === key[1] && (props = key.endsWith("Capture"), prevValue = key.slice(2, props ? key.length - 7 : void 0), tag = domElement[internalPropsKey] || null, tag = null != tag ? tag[key] : null, "function" === typeof tag && domElement.removeEventListener(prevValue, tag, props), "function" === typeof value)) {
						"function" !== typeof tag && null !== tag && (key in domElement ? domElement[key] = null : domElement.hasAttribute(key) && domElement.removeAttribute(key));
						domElement.addEventListener(prevValue, value, props);
						break a;
					}
					viewTransitionMutationContext = !0;
					key in domElement ? domElement[key] = value : !0 === value ? domElement.setAttribute(key, "") : setValueForAttribute(domElement, key, value);
				}
				return;
		}
		viewTransitionMutationContext = !0;
	}
	function setInitialProperties(domElement, tag, props) {
		switch (tag) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "img":
				listenToNonDelegatedEvent("error", domElement);
				listenToNonDelegatedEvent("load", domElement);
				var hasSrc = !1, hasSrcSet = !1, propKey;
				for (propKey in props) if (props.hasOwnProperty(propKey)) {
					var propValue = props[propKey];
					if (null != propValue) switch (propKey) {
						case "src":
							hasSrc = !0;
							break;
						case "srcSet":
							hasSrcSet = !0;
							break;
						case "children":
						case "dangerouslySetInnerHTML": throw Error(formatProdErrorMessage(137, tag));
						default: setProp(domElement, tag, propKey, propValue, props, null);
					}
				}
				hasSrcSet && setProp(domElement, tag, "srcSet", props.srcSet, props, null);
				hasSrc && setProp(domElement, tag, "src", props.src, props, null);
				return;
			case "input":
				listenToNonDelegatedEvent("invalid", domElement);
				var defaultValue = propKey = propValue = hasSrcSet = null, checked = null, defaultChecked = null;
				for (hasSrc in props) if (props.hasOwnProperty(hasSrc)) {
					var propValue$204 = props[hasSrc];
					if (null != propValue$204) switch (hasSrc) {
						case "name":
							hasSrcSet = propValue$204;
							break;
						case "type":
							propValue = propValue$204;
							break;
						case "checked":
							checked = propValue$204;
							break;
						case "defaultChecked":
							defaultChecked = propValue$204;
							break;
						case "value":
							propKey = propValue$204;
							break;
						case "defaultValue":
							defaultValue = propValue$204;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (null != propValue$204) throw Error(formatProdErrorMessage(137, tag));
							break;
						default: setProp(domElement, tag, hasSrc, propValue$204, props, null);
					}
				}
				initInput(domElement, propKey, defaultValue, checked, defaultChecked, propValue, hasSrcSet, !1);
				return;
			case "select":
				listenToNonDelegatedEvent("invalid", domElement);
				hasSrc = propValue = propKey = null;
				for (hasSrcSet in props) if (props.hasOwnProperty(hasSrcSet) && (defaultValue = props[hasSrcSet], null != defaultValue)) switch (hasSrcSet) {
					case "value":
						propKey = defaultValue;
						break;
					case "defaultValue":
						propValue = defaultValue;
						break;
					case "multiple": hasSrc = defaultValue;
					default: setProp(domElement, tag, hasSrcSet, defaultValue, props, null);
				}
				tag = propKey;
				props = propValue;
				domElement.multiple = !!hasSrc;
				null != tag ? updateOptions(domElement, !!hasSrc, tag, !1) : null != props && updateOptions(domElement, !!hasSrc, props, !0);
				return;
			case "textarea":
				listenToNonDelegatedEvent("invalid", domElement);
				propKey = hasSrcSet = hasSrc = null;
				for (propValue in props) if (props.hasOwnProperty(propValue) && (defaultValue = props[propValue], null != defaultValue)) switch (propValue) {
					case "value":
						hasSrc = defaultValue;
						break;
					case "defaultValue":
						hasSrcSet = defaultValue;
						break;
					case "children":
						propKey = defaultValue;
						break;
					case "dangerouslySetInnerHTML":
						if (null != defaultValue) throw Error(formatProdErrorMessage(91));
						break;
					default: setProp(domElement, tag, propValue, defaultValue, props, null);
				}
				initTextarea(domElement, hasSrc, hasSrcSet, propKey);
				return;
			case "option":
				for (checked in props) if (props.hasOwnProperty(checked) && (hasSrc = props[checked], null != hasSrc)) switch (checked) {
					case "selected":
						domElement.selected = hasSrc && "function" !== typeof hasSrc && "symbol" !== typeof hasSrc;
						break;
					default: setProp(domElement, tag, checked, hasSrc, props, null);
				}
				return;
			case "dialog":
				listenToNonDelegatedEvent("beforetoggle", domElement);
				listenToNonDelegatedEvent("toggle", domElement);
				listenToNonDelegatedEvent("cancel", domElement);
				listenToNonDelegatedEvent("close", domElement);
				break;
			case "iframe":
			case "object":
				listenToNonDelegatedEvent("load", domElement);
				break;
			case "video":
			case "audio":
				for (hasSrc = 0; hasSrc < mediaEventTypes.length; hasSrc++) listenToNonDelegatedEvent(mediaEventTypes[hasSrc], domElement);
				break;
			case "image":
				listenToNonDelegatedEvent("error", domElement);
				listenToNonDelegatedEvent("load", domElement);
				break;
			case "details":
				listenToNonDelegatedEvent("toggle", domElement);
				break;
			case "embed":
			case "source":
			case "link": listenToNonDelegatedEvent("error", domElement), listenToNonDelegatedEvent("load", domElement);
			case "area":
			case "base":
			case "br":
			case "col":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "track":
			case "wbr":
			case "menuitem":
				for (defaultChecked in props) if (props.hasOwnProperty(defaultChecked) && (hasSrc = props[defaultChecked], null != hasSrc)) switch (defaultChecked) {
					case "children":
					case "dangerouslySetInnerHTML": throw Error(formatProdErrorMessage(137, tag));
					default: setProp(domElement, tag, defaultChecked, hasSrc, props, null);
				}
				return;
			default: if (isCustomElement(tag)) {
				for (propValue$204 in props) props.hasOwnProperty(propValue$204) && (hasSrc = props[propValue$204], void 0 !== hasSrc && setPropOnCustomElement(domElement, tag, propValue$204, hasSrc, props, void 0));
				return;
			}
		}
		for (defaultValue in props) props.hasOwnProperty(defaultValue) && (hasSrc = props[defaultValue], null != hasSrc && setProp(domElement, tag, defaultValue, hasSrc, props, null));
	}
	var emptyProps = {};
	function updateProperties(domElement, tag, lastProps, nextProps) {
		switch (tag) {
			case "div":
			case "span":
			case "svg":
			case "path":
			case "a":
			case "g":
			case "p":
			case "li": break;
			case "input":
				var name = null, type = null, value = null, defaultValue = null, lastDefaultValue = null, checked = null, defaultChecked = null;
				for (propKey in lastProps) {
					var lastProp = lastProps[propKey];
					if (lastProps.hasOwnProperty(propKey) && null != lastProp) switch (propKey) {
						case "checked": break;
						case "value": break;
						case "defaultValue": lastDefaultValue = lastProp;
						default: nextProps.hasOwnProperty(propKey) || setProp(domElement, tag, propKey, null, nextProps, lastProp);
					}
				}
				for (var propKey$221 in nextProps) {
					var propKey = nextProps[propKey$221];
					lastProp = lastProps[propKey$221];
					if (nextProps.hasOwnProperty(propKey$221) && (null != propKey || null != lastProp)) switch (propKey$221) {
						case "type":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							type = propKey;
							break;
						case "name":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							name = propKey;
							break;
						case "checked":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							checked = propKey;
							break;
						case "defaultChecked":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							defaultChecked = propKey;
							break;
						case "value":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							value = propKey;
							break;
						case "defaultValue":
							propKey !== lastProp && (viewTransitionMutationContext = !0);
							defaultValue = propKey;
							break;
						case "children":
						case "dangerouslySetInnerHTML":
							if (null != propKey) throw Error(formatProdErrorMessage(137, tag));
							break;
						default: propKey !== lastProp && setProp(domElement, tag, propKey$221, propKey, nextProps, lastProp);
					}
				}
				updateInput(domElement, value, defaultValue, lastDefaultValue, checked, defaultChecked, type, name);
				return;
			case "select":
				propKey = value = defaultValue = propKey$221 = null;
				for (type in lastProps) if (lastDefaultValue = lastProps[type], lastProps.hasOwnProperty(type) && null != lastDefaultValue) switch (type) {
					case "value": break;
					case "multiple": propKey = lastDefaultValue;
					default: nextProps.hasOwnProperty(type) || setProp(domElement, tag, type, null, nextProps, lastDefaultValue);
				}
				for (name in nextProps) if (type = nextProps[name], lastDefaultValue = lastProps[name], nextProps.hasOwnProperty(name) && (null != type || null != lastDefaultValue)) switch (name) {
					case "value":
						type !== lastDefaultValue && (viewTransitionMutationContext = !0);
						propKey$221 = type;
						break;
					case "defaultValue":
						type !== lastDefaultValue && (viewTransitionMutationContext = !0);
						defaultValue = type;
						break;
					case "multiple": type !== lastDefaultValue && (viewTransitionMutationContext = !0), value = type;
					default: type !== lastDefaultValue && setProp(domElement, tag, name, type, nextProps, lastDefaultValue);
				}
				tag = defaultValue;
				lastProps = value;
				nextProps = propKey;
				null != propKey$221 ? updateOptions(domElement, !!lastProps, propKey$221, !1) : !!nextProps !== !!lastProps && (null != tag ? updateOptions(domElement, !!lastProps, tag, !0) : updateOptions(domElement, !!lastProps, lastProps ? [] : "", !1));
				return;
			case "textarea":
				propKey = propKey$221 = null;
				for (defaultValue in lastProps) if (name = lastProps[defaultValue], lastProps.hasOwnProperty(defaultValue) && null != name && !nextProps.hasOwnProperty(defaultValue)) switch (defaultValue) {
					case "value": break;
					case "children": break;
					default: setProp(domElement, tag, defaultValue, null, nextProps, name);
				}
				for (value in nextProps) if (name = nextProps[value], type = lastProps[value], nextProps.hasOwnProperty(value) && (null != name || null != type)) switch (value) {
					case "value":
						name !== type && (viewTransitionMutationContext = !0);
						propKey$221 = name;
						break;
					case "defaultValue":
						name !== type && (viewTransitionMutationContext = !0);
						propKey = name;
						break;
					case "children": break;
					case "dangerouslySetInnerHTML":
						if (null != name) throw Error(formatProdErrorMessage(91));
						break;
					default: name !== type && setProp(domElement, tag, value, name, nextProps, type);
				}
				updateTextarea(domElement, propKey$221, propKey);
				return;
			case "option":
				for (var propKey$237 in lastProps) if (propKey$221 = lastProps[propKey$237], lastProps.hasOwnProperty(propKey$237) && null != propKey$221 && !nextProps.hasOwnProperty(propKey$237)) switch (propKey$237) {
					case "selected":
						domElement.selected = !1;
						break;
					default: setProp(domElement, tag, propKey$237, null, nextProps, propKey$221);
				}
				for (lastDefaultValue in nextProps) if (propKey$221 = nextProps[lastDefaultValue], propKey = lastProps[lastDefaultValue], nextProps.hasOwnProperty(lastDefaultValue) && propKey$221 !== propKey && (null != propKey$221 || null != propKey)) switch (lastDefaultValue) {
					case "selected":
						propKey$221 !== propKey && (viewTransitionMutationContext = !0);
						domElement.selected = propKey$221 && "function" !== typeof propKey$221 && "symbol" !== typeof propKey$221;
						break;
					default: setProp(domElement, tag, lastDefaultValue, propKey$221, nextProps, propKey);
				}
				return;
			case "img":
			case "link":
			case "area":
			case "base":
			case "br":
			case "col":
			case "embed":
			case "hr":
			case "keygen":
			case "meta":
			case "param":
			case "source":
			case "track":
			case "wbr":
			case "menuitem":
				for (var propKey$242 in lastProps) propKey$221 = lastProps[propKey$242], lastProps.hasOwnProperty(propKey$242) && null != propKey$221 && !nextProps.hasOwnProperty(propKey$242) && setProp(domElement, tag, propKey$242, null, nextProps, propKey$221);
				for (checked in nextProps) if (propKey$221 = nextProps[checked], propKey = lastProps[checked], nextProps.hasOwnProperty(checked) && propKey$221 !== propKey && (null != propKey$221 || null != propKey)) switch (checked) {
					case "children":
					case "dangerouslySetInnerHTML":
						if (null != propKey$221) throw Error(formatProdErrorMessage(137, tag));
						break;
					default: setProp(domElement, tag, checked, propKey$221, nextProps, propKey);
				}
				return;
			default: if (isCustomElement(tag)) {
				for (var propKey$247 in lastProps) propKey$221 = lastProps[propKey$247], lastProps.hasOwnProperty(propKey$247) && void 0 !== propKey$221 && !nextProps.hasOwnProperty(propKey$247) && setPropOnCustomElement(domElement, tag, propKey$247, void 0, nextProps, propKey$221);
				for (defaultChecked in nextProps) propKey$221 = nextProps[defaultChecked], propKey = lastProps[defaultChecked], !nextProps.hasOwnProperty(defaultChecked) || propKey$221 === propKey || void 0 === propKey$221 && void 0 === propKey || setPropOnCustomElement(domElement, tag, defaultChecked, propKey$221, nextProps, propKey);
				return;
			}
		}
		for (var propKey$252 in lastProps) propKey$221 = lastProps[propKey$252], lastProps.hasOwnProperty(propKey$252) && null != propKey$221 && !nextProps.hasOwnProperty(propKey$252) && setProp(domElement, tag, propKey$252, null, nextProps, propKey$221);
		for (lastProp in nextProps) propKey$221 = nextProps[lastProp], propKey = lastProps[lastProp], !nextProps.hasOwnProperty(lastProp) || propKey$221 === propKey || null == propKey$221 && null == propKey || setProp(domElement, tag, lastProp, propKey$221, nextProps, propKey);
	}
	function isLikelyStaticResource(initiatorType) {
		switch (initiatorType) {
			case "css":
			case "script":
			case "font":
			case "img":
			case "image":
			case "input":
			case "link": return !0;
			default: return !1;
		}
	}
	function estimateBandwidth() {
		if ("function" === typeof performance.getEntriesByType) {
			for (var count = 0, bits = 0, resourceEntries = performance.getEntriesByType("resource"), i = 0; i < resourceEntries.length; i++) {
				var entry = resourceEntries[i], transferSize = entry.transferSize, initiatorType = entry.initiatorType, duration = entry.duration;
				if (transferSize && duration && isLikelyStaticResource(initiatorType)) {
					initiatorType = 0;
					duration = entry.responseEnd;
					for (i += 1; i < resourceEntries.length; i++) {
						var overlapEntry = resourceEntries[i], overlapStartTime = overlapEntry.startTime;
						if (overlapStartTime > duration) break;
						var overlapTransferSize = overlapEntry.transferSize, overlapInitiatorType = overlapEntry.initiatorType;
						overlapTransferSize && isLikelyStaticResource(overlapInitiatorType) && (overlapEntry = overlapEntry.responseEnd, initiatorType += overlapTransferSize * (overlapEntry < duration ? 1 : (duration - overlapStartTime) / (overlapEntry - overlapStartTime)));
					}
					--i;
					bits += 8 * (transferSize + initiatorType) / (entry.duration / 1e3);
					count++;
					if (10 < count) break;
				}
			}
			if (0 < count) return bits / count / 1e6;
		}
		return navigator.connection && (count = navigator.connection.downlink, "number" === typeof count) ? count : 5;
	}
	var eventsEnabled = null;
	var selectionInformation = null;
	function getOwnerDocumentFromRootContainer(rootContainerElement) {
		return 9 === rootContainerElement.nodeType ? rootContainerElement : rootContainerElement.ownerDocument;
	}
	function getOwnHostContext(namespaceURI) {
		switch (namespaceURI) {
			case "http://www.w3.org/2000/svg": return 1;
			case "http://www.w3.org/1998/Math/MathML": return 2;
			default: return 0;
		}
	}
	function getChildHostContextProd(parentNamespace, type) {
		if (0 === parentNamespace) switch (type) {
			case "svg": return 1;
			case "math": return 2;
			default: return 0;
		}
		return 1 === parentNamespace && "foreignObject" === type ? 0 : parentNamespace;
	}
	function createHoistableInstance(type, props, rootContainerInstance, internalInstanceHandle) {
		rootContainerInstance = getOwnerDocumentFromRootContainer(rootContainerInstance).createElement(type);
		rootContainerInstance[internalInstanceKey] = internalInstanceHandle;
		rootContainerInstance[internalPropsKey] = props;
		setInitialProperties(rootContainerInstance, type, props);
		markNodeAsHoistable(rootContainerInstance);
		return rootContainerInstance;
	}
	function shouldSetTextContent(type, props) {
		return "textarea" === type || "noscript" === type || "string" === typeof props.children || "number" === typeof props.children || "bigint" === typeof props.children || "object" === typeof props.dangerouslySetInnerHTML && null !== props.dangerouslySetInnerHTML && null != props.dangerouslySetInnerHTML.__html;
	}
	var currentPopstateTransitionEvent = null;
	function shouldAttemptEagerTransition() {
		var event = window.event;
		if (event && "popstate" === event.type) {
			if (event === currentPopstateTransitionEvent) return !1;
			currentPopstateTransitionEvent = event;
			return !0;
		}
		currentPopstateTransitionEvent = null;
		return !1;
	}
	var scheduleTimeout = "function" === typeof setTimeout ? setTimeout : void 0;
	var cancelTimeout = "function" === typeof clearTimeout ? clearTimeout : void 0;
	var localPromise = "function" === typeof Promise ? Promise : void 0;
	var localRequestAnimationFrame = "function" === typeof requestAnimationFrame ? requestAnimationFrame : scheduleTimeout;
	var scheduleMicrotask = "function" === typeof queueMicrotask ? queueMicrotask : "undefined" !== typeof localPromise ? function(callback) {
		return localPromise.resolve(null).then(callback).catch(handleErrorInNextTick);
	} : scheduleTimeout;
	function handleErrorInNextTick(error) {
		setTimeout(function() {
			throw error;
		});
	}
	function isSingletonScope(type) {
		return "head" === type;
	}
	function clearHydrationBoundary(parentInstance, hydrationInstance) {
		var node = hydrationInstance, depth = 0;
		do {
			var nextNode = node.nextSibling;
			parentInstance.removeChild(node);
			if (nextNode && 8 === nextNode.nodeType) if (node = nextNode.data, "/$" === node || "/&" === node) {
				if (0 === depth) {
					parentInstance.removeChild(nextNode);
					retryIfBlockedOn(hydrationInstance);
					return;
				}
				depth--;
			} else if ("$" === node || "$?" === node || "$~" === node || "$!" === node || "&" === node) depth++;
			else if ("html" === node) clearSingletonPreambleContribution(parentInstance.ownerDocument.documentElement);
			else if ("head" === node) {
				node = parentInstance.ownerDocument.head;
				clearSingletonPreambleContribution(node);
				for (var node$jscomp$0 = node.firstChild; node$jscomp$0;) {
					var nextNode$jscomp$0 = node$jscomp$0.nextSibling, nodeName = node$jscomp$0.nodeName;
					node$jscomp$0[internalHoistableMarker] || "SCRIPT" === nodeName || "STYLE" === nodeName || "LINK" === nodeName && "stylesheet" === node$jscomp$0.rel.toLowerCase() || node.removeChild(node$jscomp$0);
					node$jscomp$0 = nextNode$jscomp$0;
				}
			} else "body" === node && clearSingletonPreambleContribution(parentInstance.ownerDocument.body);
			node = nextNode;
		} while (node);
		retryIfBlockedOn(hydrationInstance);
	}
	function hideOrUnhideDehydratedBoundary(suspenseInstance, isHidden) {
		var node = suspenseInstance;
		suspenseInstance = 0;
		do {
			var nextNode = node.nextSibling;
			1 === node.nodeType ? isHidden ? (node._stashedDisplay = node.style.display, node.style.display = "none") : (node.style.display = node._stashedDisplay || "", "" === node.getAttribute("style") && node.removeAttribute("style")) : 3 === node.nodeType && (isHidden ? (node._stashedText = node.nodeValue, node.nodeValue = "") : node.nodeValue = node._stashedText || "");
			if (nextNode && 8 === nextNode.nodeType) if (node = nextNode.data, "/$" === node) if (0 === suspenseInstance) break;
			else suspenseInstance--;
			else "$" !== node && "$?" !== node && "$~" !== node && "$!" !== node || suspenseInstance++;
			node = nextNode;
		} while (node);
	}
	function applyViewTransitionName(instance, name, className) {
		name = CSS.escape(name) !== name ? "r-" + btoa(name).replace(/=/g, "") : name;
		instance.style.viewTransitionName = name;
		null != className && (instance.style.viewTransitionClass = className);
		className = getComputedStyle(instance);
		if ("inline" === className.display) {
			name = instance.getClientRects();
			if (1 === name.length) var JSCompiler_inline_result = 1;
			else for (var i = JSCompiler_inline_result = 0; i < name.length; i++) {
				var rect = name[i];
				0 < rect.width && 0 < rect.height && JSCompiler_inline_result++;
			}
			1 === JSCompiler_inline_result && (instance = instance.style, instance.display = 1 === name.length ? "inline-block" : "block", instance.marginTop = "-" + className.paddingTop, instance.marginBottom = "-" + className.paddingBottom);
		}
	}
	function restoreViewTransitionName(instance, props) {
		instance = instance.style;
		props = props.style;
		var viewTransitionName = null != props ? props.hasOwnProperty("viewTransitionName") ? props.viewTransitionName : props.hasOwnProperty("view-transition-name") ? props["view-transition-name"] : null : null;
		instance.viewTransitionName = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : ("" + viewTransitionName).trim();
		viewTransitionName = null != props ? props.hasOwnProperty("viewTransitionClass") ? props.viewTransitionClass : props.hasOwnProperty("view-transition-class") ? props["view-transition-class"] : null : null;
		instance.viewTransitionClass = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : ("" + viewTransitionName).trim();
		"inline-block" === instance.display && (null == props ? instance.display = instance.margin = "" : (viewTransitionName = props.display, instance.display = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : viewTransitionName, viewTransitionName = props.margin, null != viewTransitionName ? instance.margin = viewTransitionName : (viewTransitionName = props.hasOwnProperty("marginTop") ? props.marginTop : props["margin-top"], instance.marginTop = null == viewTransitionName || "boolean" === typeof viewTransitionName ? "" : viewTransitionName, props = props.hasOwnProperty("marginBottom") ? props.marginBottom : props["margin-bottom"], instance.marginBottom = null == props || "boolean" === typeof props ? "" : props)));
	}
	function createMeasurement(rect, computedStyle, element) {
		element = element.ownerDocument.defaultView;
		return {
			rect,
			abs: "absolute" === computedStyle.position || "fixed" === computedStyle.position,
			clip: "none" !== computedStyle.clipPath || "visible" !== computedStyle.overflow || "none" !== computedStyle.filter || "none" !== computedStyle.mask || "none" !== computedStyle.mask || "0px" !== computedStyle.borderRadius,
			view: 0 <= rect.bottom && 0 <= rect.right && rect.top <= element.innerHeight && rect.left <= element.innerWidth
		};
	}
	function measureInstance(instance) {
		return createMeasurement(instance.getBoundingClientRect(), getComputedStyle(instance), instance);
	}
	function measureClonedInstance(instance) {
		var measuredRect = instance.getBoundingClientRect();
		measuredRect = new DOMRect(measuredRect.x + 2e4, measuredRect.y + 2e4, measuredRect.width, measuredRect.height);
		var computedStyle = getComputedStyle(instance);
		return createMeasurement(measuredRect, computedStyle, instance);
	}
	function forceLayout(ownerDocument) {
		return ownerDocument.documentElement.clientHeight;
	}
	function waitForImageToLoad(resolve) {
		this.addEventListener("load", resolve);
		this.addEventListener("error", resolve);
	}
	function startViewTransition(suspendedState, rootContainer, transitionTypes, mutationCallback, layoutCallback, afterMutationCallback, spawnedWorkCallback, passiveCallback, errorCallback) {
		var ownerDocument = 9 === rootContainer.nodeType ? rootContainer : rootContainer.ownerDocument;
		try {
			var transition = ownerDocument.startViewTransition({
				update: function() {
					var ownerWindow = ownerDocument.defaultView, pendingNavigation = ownerWindow.navigation && ownerWindow.navigation.transition, previousFontLoadingStatus = ownerDocument.fonts.status;
					mutationCallback();
					var blockingPromises = [];
					"loaded" === previousFontLoadingStatus && (forceLayout(ownerDocument), "loading" === ownerDocument.fonts.status && blockingPromises.push(ownerDocument.fonts.ready));
					previousFontLoadingStatus = blockingPromises.length;
					if (null !== suspendedState) for (var suspenseyImages = suspendedState.suspenseyImages, imgBytes = 0, i = 0; i < suspenseyImages.length; i++) {
						var suspenseyImage = suspenseyImages[i];
						if (!suspenseyImage.complete) {
							var rect = suspenseyImage.getBoundingClientRect();
							if (0 < rect.bottom && 0 < rect.right && rect.top < ownerWindow.innerHeight && rect.left < ownerWindow.innerWidth) {
								imgBytes += estimateImageBytes(suspenseyImage);
								if (imgBytes > estimatedBytesWithinLimit) {
									blockingPromises.length = previousFontLoadingStatus;
									break;
								}
								suspenseyImage = new Promise(waitForImageToLoad.bind(suspenseyImage));
								blockingPromises.push(suspenseyImage);
							}
						}
					}
					if (0 < blockingPromises.length) return ownerWindow = Promise.race([Promise.all(blockingPromises), new Promise(function(resolve) {
						return setTimeout(resolve, 500);
					})]).then(layoutCallback, layoutCallback), (pendingNavigation ? Promise.allSettled([pendingNavigation.finished, ownerWindow]) : ownerWindow).then(afterMutationCallback, afterMutationCallback);
					layoutCallback();
					if (pendingNavigation) return pendingNavigation.finished.then(afterMutationCallback, afterMutationCallback);
					afterMutationCallback();
				},
				types: transitionTypes
			});
			ownerDocument.__reactViewTransition = transition;
			var viewTransitionAnimations = [];
			transition.ready.then(function() {
				for (var animations = ownerDocument.documentElement.getAnimations({ subtree: !0 }), i = 0; i < animations.length; i++) {
					var animation = animations[i], effect = animation.effect, pseudoElement = effect.pseudoElement;
					if (null != pseudoElement && pseudoElement.startsWith("::view-transition")) {
						viewTransitionAnimations.push(animation);
						animation = effect.getKeyframes();
						for (var height = pseudoElement = void 0, unchangedDimensions = !0, j = 0; j < animation.length; j++) {
							var keyframe = animation[j], w = keyframe.width;
							if (void 0 === pseudoElement) pseudoElement = w;
							else if (pseudoElement !== w) {
								unchangedDimensions = !1;
								break;
							}
							w = keyframe.height;
							if (void 0 === height) height = w;
							else if (height !== w) {
								unchangedDimensions = !1;
								break;
							}
							delete keyframe.width;
							delete keyframe.height;
							"none" === keyframe.transform && delete keyframe.transform;
						}
						unchangedDimensions && void 0 !== pseudoElement && void 0 !== height && (effect.setKeyframes(animation), unchangedDimensions = getComputedStyle(effect.target, effect.pseudoElement), unchangedDimensions.width !== pseudoElement || unchangedDimensions.height !== height) && (unchangedDimensions = animation[0], unchangedDimensions.width = pseudoElement, unchangedDimensions.height = height, unchangedDimensions = animation[animation.length - 1], unchangedDimensions.width = pseudoElement, unchangedDimensions.height = height, effect.setKeyframes(animation));
					}
				}
				spawnedWorkCallback();
			}, function(error) {
				ownerDocument.__reactViewTransition === transition && (ownerDocument.__reactViewTransition = null);
				try {
					if ("object" === typeof error && null !== error) switch (error.name) {
						case "InvalidStateError": if ("View transition was skipped because document visibility state is hidden." === error.message || "Skipping view transition because document visibility state has become hidden." === error.message || "Skipping view transition because viewport size changed." === error.message || "Transition was aborted because of invalid state" === error.message) error = null;
					}
					null !== error && errorCallback(error);
				} finally {
					mutationCallback(), layoutCallback(), spawnedWorkCallback();
				}
			});
			transition.finished.finally(function() {
				for (var i = 0; i < viewTransitionAnimations.length; i++) viewTransitionAnimations[i].cancel();
				ownerDocument.__reactViewTransition === transition && (ownerDocument.__reactViewTransition = null);
				passiveCallback();
			});
			return transition;
		} catch (x) {
			return mutationCallback(), layoutCallback(), spawnedWorkCallback(), null;
		}
	}
	function ViewTransitionPseudoElement(pseudo, name) {
		this._scope = document.documentElement;
		this._selector = "::view-transition-" + pseudo + "(" + name + ")";
	}
	ViewTransitionPseudoElement.prototype.animate = function(keyframes, options) {
		options = "number" === typeof options ? { duration: options } : assign({}, options);
		options.pseudoElement = this._selector;
		return this._scope.animate(keyframes, options);
	};
	ViewTransitionPseudoElement.prototype.getAnimations = function() {
		for (var scope = this._scope, selector = this._selector, animations = scope.getAnimations({ subtree: !0 }), result = [], i = 0; i < animations.length; i++) {
			var effect = animations[i].effect;
			null !== effect && effect.target === scope && effect.pseudoElement === selector && result.push(animations[i]);
		}
		return result;
	};
	ViewTransitionPseudoElement.prototype.getComputedStyle = function() {
		return getComputedStyle(this._scope, this._selector);
	};
	function createViewTransitionInstance(name) {
		return {
			name,
			group: new ViewTransitionPseudoElement("group", name),
			imagePair: new ViewTransitionPseudoElement("image-pair", name),
			old: new ViewTransitionPseudoElement("old", name),
			new: new ViewTransitionPseudoElement("new", name)
		};
	}
	function FragmentInstance(fragmentFiber) {
		this._fragmentFiber = fragmentFiber;
		this._observers = this._eventListeners = null;
	}
	FragmentInstance.prototype.addEventListener = function(type, listener, optionsOrUseCapture) {
		var signal = null, cleanup = null;
		if (null != optionsOrUseCapture && "boolean" !== typeof optionsOrUseCapture && (signal = optionsOrUseCapture.signal || null, null !== signal && signal.aborted)) return;
		null === this._eventListeners && (this._eventListeners = []);
		var listeners = this._eventListeners;
		if (-1 === indexOfEventListener(listeners, type, listener, optionsOrUseCapture)) {
			var fragmentInstance = this, attachedListener = listener;
			null != optionsOrUseCapture && "boolean" !== typeof optionsOrUseCapture && !0 === optionsOrUseCapture.once && (attachedListener = function(event) {
				fragmentInstance.removeEventListener(type, listener, optionsOrUseCapture);
				"function" === typeof listener ? listener.call(this, event) : listener.handleEvent(event);
			});
			null !== signal && (cleanup = fragmentInstance.removeEventListener.bind(fragmentInstance, type, listener, optionsOrUseCapture), signal.addEventListener("abort", cleanup, { once: !0 }), cleanup = signal.removeEventListener.bind(signal, "abort", cleanup));
			signal = getAttachOptions(optionsOrUseCapture);
			listeners.push({
				type,
				listener,
				optionsOrUseCapture,
				attachedListener,
				cleanup
			});
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, addEventListenerToChild, type, attachedListener, signal);
		}
		this._eventListeners = listeners;
	};
	function addEventListenerToChild(child, type, listener, optionsOrUseCapture) {
		getInstanceFromHostFiber(child).addEventListener(type, listener, optionsOrUseCapture);
		return !1;
	}
	FragmentInstance.prototype.removeEventListener = function(type, listener, optionsOrUseCapture) {
		var listeners = this._eventListeners;
		if (null !== listeners && (listener = indexOfEventListener(listeners, type, listener, optionsOrUseCapture), -1 !== listener)) {
			var _listeners$index = listeners[listener];
			optionsOrUseCapture = _listeners$index.attachedListener;
			var cleanup = _listeners$index.cleanup;
			_listeners$index = getAttachOptions(_listeners$index.optionsOrUseCapture);
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, removeEventListenerFromChild, type, optionsOrUseCapture, _listeners$index);
			listeners.splice(listener, 1);
			null !== cleanup && cleanup();
		}
	};
	function removeEventListenerFromChild(child, type, listener, optionsOrUseCapture) {
		getInstanceFromHostFiber(child).removeEventListener(type, listener, optionsOrUseCapture);
		return !1;
	}
	function getAttachOptions(opts) {
		return null != opts && "boolean" !== typeof opts && (!0 === opts.once || opts.signal instanceof AbortSignal) ? {
			capture: opts.capture,
			passive: opts.passive
		} : opts;
	}
	function normalizeListenerOptions(opts) {
		return null == opts ? "c=0" : "boolean" === typeof opts ? "c=" + (opts ? "1" : "0") : "c=" + (opts.capture ? "1" : "0");
	}
	function indexOfEventListener(eventListeners, type, listener, optionsOrUseCapture) {
		if (0 === eventListeners.length) return -1;
		optionsOrUseCapture = normalizeListenerOptions(optionsOrUseCapture);
		for (var i = 0; i < eventListeners.length; i++) {
			var item = eventListeners[i];
			if (item.type === type && item.listener === listener && normalizeListenerOptions(item.optionsOrUseCapture) === optionsOrUseCapture) return i;
		}
		return -1;
	}
	FragmentInstance.prototype.dispatchEvent = function(event) {
		var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
		if (null === parentHostFiber) return !0;
		parentHostFiber = getInstanceFromHostFiber(parentHostFiber);
		var eventListeners = this._eventListeners;
		if (null !== eventListeners && 0 < eventListeners.length || !event.bubbles) {
			var temp = 9 === parentHostFiber.nodeType ? parentHostFiber.createComment("") : document.createTextNode("");
			if (eventListeners) for (var i = 0; i < eventListeners.length; i++) {
				var _eventListeners$i = eventListeners[i];
				temp.addEventListener(_eventListeners$i.type, _eventListeners$i.attachedListener, getAttachOptions(_eventListeners$i.optionsOrUseCapture));
			}
			parentHostFiber.appendChild(temp);
			event = temp.dispatchEvent(event);
			if (eventListeners) for (i = 0; i < eventListeners.length; i++) _eventListeners$i = eventListeners[i], temp.removeEventListener(_eventListeners$i.type, _eventListeners$i.attachedListener, getAttachOptions(_eventListeners$i.optionsOrUseCapture));
			parentHostFiber.removeChild(temp);
			return event;
		}
		return parentHostFiber.dispatchEvent(event);
	};
	FragmentInstance.prototype.focus = function(focusOptions) {
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !0, setFocusOnFiberIfFocusable, focusOptions, void 0, void 0);
	};
	function setFocusOnFiberIfFocusable(fiber, focusOptions) {
		if (6 === fiber.tag) return !1;
		fiber = getInstanceFromHostFiber(fiber);
		return setFocusIfFocusable(fiber, focusOptions);
	}
	FragmentInstance.prototype.focusLast = function(focusOptions) {
		var children = [];
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !0, collectChildren, children, void 0, void 0);
		for (var i = children.length - 1; 0 <= i && !setFocusOnFiberIfFocusable(children[i], focusOptions); i--);
	};
	function collectChildren(child, collection) {
		collection.push(child);
		return !1;
	}
	FragmentInstance.prototype.blur = function() {
		var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
		null !== parentHostFiber && (parentHostFiber = getInstanceFromHostFiber(parentHostFiber), parentHostFiber = getOwnerDocumentFromRootContainer(parentHostFiber).activeElement, null !== parentHostFiber && traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, blurActiveElementWithinFragment, parentHostFiber, void 0, void 0));
	};
	function blurActiveElementWithinFragment(child, activeElement) {
		if (6 === child.tag) return !1;
		child = getInstanceFromHostFiber(child);
		return child === activeElement || child.contains(activeElement) ? (activeElement.blur(), !0) : !1;
	}
	FragmentInstance.prototype.observeUsing = function(observer) {
		null === this._observers && (this._observers = /* @__PURE__ */ new Set());
		this._observers.add(observer);
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, observeChild, observer, void 0, void 0);
	};
	function observeChild(child, observer) {
		if (6 === child.tag) return !1;
		child = getInstanceFromHostFiber(child);
		observer.observe(child);
		return !1;
	}
	FragmentInstance.prototype.unobserveUsing = function(observer) {
		var observers = this._observers;
		if (null !== observers && observers.has(observer)) {
			observers.delete(observer);
			traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, unobserveChild, observer, void 0, void 0);
			for (var i = observers = 0; i < pendingIntersectionUnobserves.length; i++) {
				var pending = pendingIntersectionUnobserves[i];
				pending.fragmentInstance === this && pending.observer === observer ? observer.unobserve(pending.instance) : pendingIntersectionUnobserves[observers++] = pending;
			}
			pendingIntersectionUnobserves.length = observers;
		}
	};
	function unobserveChild(child, observer) {
		if (6 === child.tag) return !1;
		child = getInstanceFromHostFiber(child);
		observer.unobserve(child);
		return !1;
	}
	var pendingIntersectionUnobserves = [];
	var intersectionUnobserveScheduled = !1;
	function schedulePendingIntersectionUnobserve(fragmentInstance, observer, instance) {
		pendingIntersectionUnobserves.push({
			fragmentInstance,
			observer,
			instance
		});
		intersectionUnobserveScheduled || (intersectionUnobserveScheduled = !0, requestPostPaintCallback(function() {
			intersectionUnobserveScheduled = !1;
			var pending = pendingIntersectionUnobserves;
			pendingIntersectionUnobserves = [];
			for (var i = 0; i < pending.length; i++) {
				var item = pending[i];
				item.observer.unobserve(item.instance);
			}
		}));
	}
	FragmentInstance.prototype.getClientRects = function() {
		var rects = [];
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, collectClientRects, rects, void 0, void 0);
		return rects;
	};
	function collectClientRects(child, rects) {
		if (6 === child.tag) {
			child = child.stateNode;
			var range = child.ownerDocument.createRange();
			range.selectNodeContents(child);
			rects.push.apply(rects, range.getClientRects());
		} else child = getInstanceFromHostFiber(child), rects.push.apply(rects, child.getClientRects());
		return !1;
	}
	FragmentInstance.prototype.getRootNode = function(getRootNodeOptions) {
		var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
		return null === parentHostFiber ? this : getInstanceFromHostFiber(parentHostFiber).getRootNode(getRootNodeOptions);
	};
	FragmentInstance.prototype.compareDocumentPosition = function(otherNode) {
		var parentHostFiber = getFragmentParentInstanceOrContainerFiber(this._fragmentFiber);
		if (null === parentHostFiber) return Node.DOCUMENT_POSITION_DISCONNECTED;
		var children = [];
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, collectChildren, children, void 0, void 0);
		var parentHostInstance = getInstanceFromHostFiber(parentHostFiber);
		if (0 === children.length) {
			children = parentHostInstance;
			if (fiberIsPortaledIntoHost(this._fragmentFiber)) {
				a: {
					for (parentHostFiber = this._fragmentFiber.return; null !== parentHostFiber;) {
						if (4 === parentHostFiber.tag) {
							parentHostFiber = parentHostFiber.stateNode.containerInfo;
							break a;
						}
						if (3 === parentHostFiber.tag || 5 === parentHostFiber.tag || 27 === parentHostFiber.tag) break;
						parentHostFiber = parentHostFiber.return;
					}
					parentHostFiber = null;
				}
				null != parentHostFiber && (children = parentHostFiber);
			}
			parentHostFiber = this._fragmentFiber;
			var result = parentHostInstance = children.compareDocumentPosition(otherNode);
			children === otherNode ? result = Node.DOCUMENT_POSITION_CONTAINS : parentHostInstance & Node.DOCUMENT_POSITION_CONTAINED_BY && (children = getFragmentInstanceOrTextInstanceSiblings(parentHostFiber)[1], null === children ? result = Node.DOCUMENT_POSITION_PRECEDING : (otherNode = getInstanceFromHostFiber(children).compareDocumentPosition(otherNode), result = 0 === otherNode || otherNode & Node.DOCUMENT_POSITION_FOLLOWING ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING));
			return result |= Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
		}
		parentHostFiber = getInstanceFromHostFiber(children[0]);
		result = getInstanceFromHostFiber(children[children.length - 1]);
		var parentHostInstanceFromDOM = fiberIsPortaledIntoHost(this._fragmentFiber) ? parentHostFiber.parentElement : parentHostInstance;
		if (null == parentHostInstanceFromDOM) return Node.DOCUMENT_POSITION_DISCONNECTED;
		parentHostInstance = parentHostInstanceFromDOM.compareDocumentPosition(parentHostFiber) & Node.DOCUMENT_POSITION_CONTAINED_BY;
		parentHostInstanceFromDOM = parentHostInstanceFromDOM.compareDocumentPosition(result) & Node.DOCUMENT_POSITION_CONTAINED_BY;
		var firstResult = parentHostFiber.compareDocumentPosition(otherNode), lastResult = result.compareDocumentPosition(otherNode), otherNodeIsWithinFirstOrLastChild = firstResult & Node.DOCUMENT_POSITION_CONTAINED_BY || lastResult & Node.DOCUMENT_POSITION_CONTAINED_BY;
		lastResult = parentHostInstance && parentHostInstanceFromDOM && firstResult & Node.DOCUMENT_POSITION_FOLLOWING && lastResult & Node.DOCUMENT_POSITION_PRECEDING;
		parentHostFiber = parentHostInstance && parentHostFiber === otherNode || parentHostInstanceFromDOM && result === otherNode || otherNodeIsWithinFirstOrLastChild || lastResult ? Node.DOCUMENT_POSITION_CONTAINED_BY : !parentHostInstance && parentHostFiber === otherNode || !parentHostInstanceFromDOM && result === otherNode ? Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC : firstResult;
		return parentHostFiber & Node.DOCUMENT_POSITION_DISCONNECTED || parentHostFiber & Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC || validateDocumentPositionWithFiberTree(parentHostFiber, this._fragmentFiber, children[0], children[children.length - 1], otherNode) ? parentHostFiber : Node.DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC;
	};
	function validateDocumentPositionWithFiberTree(documentPosition, fragmentFiber, precedingBoundaryFiber, followingBoundaryFiber, otherNode) {
		var otherFiber = getClosestInstanceFromNode(otherNode);
		if (documentPosition & Node.DOCUMENT_POSITION_CONTAINED_BY) {
			if (precedingBoundaryFiber = !!otherFiber) a: {
				for (; null !== otherFiber;) {
					if (7 === otherFiber.tag && (otherFiber === fragmentFiber || otherFiber.alternate === fragmentFiber)) {
						precedingBoundaryFiber = !0;
						break a;
					}
					otherFiber = otherFiber.return;
				}
				precedingBoundaryFiber = !1;
			}
			return precedingBoundaryFiber;
		}
		if (documentPosition & Node.DOCUMENT_POSITION_CONTAINS) {
			if (null === otherFiber) return otherFiber = otherNode.ownerDocument, otherNode === otherFiber || otherNode === otherFiber.documentElement || otherNode === otherFiber.body;
			a: {
				otherFiber = fragmentFiber;
				for (fragmentFiber = getFragmentParentInstanceOrContainerFiber(fragmentFiber); null !== otherFiber;) {
					if (!(5 !== otherFiber.tag && 3 !== otherFiber.tag && 27 !== otherFiber.tag || otherFiber !== fragmentFiber && otherFiber.alternate !== fragmentFiber)) {
						otherFiber = !0;
						break a;
					}
					otherFiber = otherFiber.return;
				}
				otherFiber = !1;
			}
			return otherFiber;
		}
		return documentPosition & Node.DOCUMENT_POSITION_PRECEDING ? ((fragmentFiber = !!otherFiber) && !(fragmentFiber = otherFiber === precedingBoundaryFiber) && (fragmentFiber = getLowestCommonAncestor(precedingBoundaryFiber, otherFiber, getParentForFragmentAncestors), null === fragmentFiber ? fragmentFiber = !1 : (traverseVisibleInstancesAndTextInstances(fragmentFiber, !0, isFiberPrecedingCheck, otherFiber, precedingBoundaryFiber), otherFiber = searchTarget, searchTarget = null, fragmentFiber = null !== otherFiber)), fragmentFiber) : documentPosition & Node.DOCUMENT_POSITION_FOLLOWING ? ((fragmentFiber = !!otherFiber) && !(fragmentFiber = otherFiber === followingBoundaryFiber) && (fragmentFiber = getLowestCommonAncestor(followingBoundaryFiber, otherFiber, getParentForFragmentAncestors), null === fragmentFiber ? fragmentFiber = !1 : (traverseVisibleInstancesAndTextInstances(fragmentFiber, !0, isFiberFollowingCheck, otherFiber, followingBoundaryFiber), otherFiber = searchTarget, searchBoundary = searchTarget = null, fragmentFiber = null !== otherFiber)), fragmentFiber) : !1;
	}
	function scrollTextNodeIntoView(textNode, resolvedAlignToTop) {
		var range = textNode.ownerDocument.createRange();
		range.selectNodeContents(textNode);
		textNode = range.getBoundingClientRect();
		window.scrollTo(window.scrollX + textNode.left, resolvedAlignToTop ? window.scrollY + textNode.top : window.scrollY + textNode.bottom - window.innerHeight);
	}
	FragmentInstance.prototype.scrollIntoView = function(alignToTop) {
		if ("object" === typeof alignToTop) throw Error(formatProdErrorMessage(566));
		var children = [];
		traverseVisibleInstancesAndTextInstances(this._fragmentFiber.child, !1, collectChildren, children, void 0, void 0);
		var resolvedAlignToTop = !1 !== alignToTop;
		if (0 === children.length) {
			var hostSiblings = getFragmentInstanceOrTextInstanceSiblings(this._fragmentFiber);
			hostSiblings = resolvedAlignToTop ? hostSiblings[1] || hostSiblings[0] || getFragmentParentInstanceOrContainerFiber(this._fragmentFiber) : hostSiblings[0] || hostSiblings[1];
			if (null === hostSiblings) return;
			if (6 === hostSiblings.tag) {
				alignToTop = getInstanceFromHostFiber(hostSiblings);
				scrollTextNodeIntoView(alignToTop, resolvedAlignToTop);
				return;
			}
			hostSiblings = getInstanceFromHostFiber(hostSiblings);
			if (9 !== hostSiblings.nodeType) {
				if (11 === hostSiblings.nodeType) {
					resolvedAlignToTop = "host" in hostSiblings ? hostSiblings.host : null;
					null !== resolvedAlignToTop && resolvedAlignToTop.scrollIntoView(alignToTop);
					return;
				}
				hostSiblings.scrollIntoView(alignToTop);
			}
		}
		for (hostSiblings = resolvedAlignToTop ? children.length - 1 : 0; hostSiblings !== (resolvedAlignToTop ? -1 : children.length);) {
			var child = children[hostSiblings];
			6 === child.tag ? (child = getInstanceFromHostFiber(child), scrollTextNodeIntoView(child, resolvedAlignToTop)) : getInstanceFromHostFiber(child).scrollIntoView(alignToTop);
			hostSiblings += resolvedAlignToTop ? -1 : 1;
		}
	};
	function addFragmentHandleToFiber(child, fragmentInstance) {
		child = getInstanceFromHostFiber(child);
		addFragmentHandleToInstance(child, fragmentInstance);
		return !1;
	}
	function addFragmentHandleToInstance(instance, fragmentInstance) {
		instance.reactFragments ??= /* @__PURE__ */ new Set();
		instance.reactFragments.add(fragmentInstance);
	}
	function commitNewChildToFragmentInstance(childInstance, fragmentInstance) {
		var eventListeners = fragmentInstance._eventListeners;
		if (null !== eventListeners) for (var i$jscomp$0 = 0; i$jscomp$0 < eventListeners.length; i$jscomp$0++) {
			var _eventListeners$i3 = eventListeners[i$jscomp$0];
			childInstance.addEventListener(_eventListeners$i3.type, _eventListeners$i3.attachedListener, getAttachOptions(_eventListeners$i3.optionsOrUseCapture));
		}
		3 !== childInstance.nodeType && (eventListeners = fragmentInstance._observers, null !== eventListeners && eventListeners.forEach(function(observer) {
			for (var writeIdx = 0, i = 0; i < pendingIntersectionUnobserves.length; i++) {
				var pending = pendingIntersectionUnobserves[i];
				if (pending.fragmentInstance !== fragmentInstance || pending.observer !== observer || pending.instance !== childInstance) pendingIntersectionUnobserves[writeIdx++] = pending;
			}
			pendingIntersectionUnobserves.length = writeIdx;
			observer.observe(childInstance);
		}), addFragmentHandleToInstance(childInstance, fragmentInstance));
	}
	function deleteChildFromFragmentInstance(childInstance, fragmentInstance) {
		var eventListeners = fragmentInstance._eventListeners;
		if (null !== eventListeners) for (var i = 0; i < eventListeners.length; i++) {
			var _eventListeners$i4 = eventListeners[i];
			childInstance.removeEventListener(_eventListeners$i4.type, _eventListeners$i4.attachedListener, getAttachOptions(_eventListeners$i4.optionsOrUseCapture));
		}
		3 !== childInstance.nodeType && (eventListeners = fragmentInstance._observers, null !== eventListeners && eventListeners.forEach(function(observer) {
			"string" === typeof observer.rootMargin ? schedulePendingIntersectionUnobserve(fragmentInstance, observer, childInstance) : observer.unobserve(childInstance);
		}), null != childInstance.reactFragments && childInstance.reactFragments.delete(fragmentInstance));
	}
	function clearContainerSparingly(container) {
		var nextNode = container.firstChild;
		nextNode && 10 === nextNode.nodeType && (nextNode = nextNode.nextSibling);
		for (; nextNode;) {
			var node = nextNode;
			nextNode = nextNode.nextSibling;
			switch (node.nodeName) {
				case "HTML":
				case "HEAD":
				case "BODY":
					clearContainerSparingly(node);
					detachDeletedInstance(node);
					continue;
				case "SCRIPT":
				case "STYLE": continue;
				case "LINK": if ("stylesheet" === node.rel.toLowerCase()) continue;
			}
			container.removeChild(node);
		}
	}
	function canHydrateInstance(instance, type, props, inRootOrSingleton) {
		for (; 1 === instance.nodeType;) {
			var anyProps = props;
			if (instance.nodeName.toLowerCase() !== type.toLowerCase()) {
				if (!inRootOrSingleton && ("INPUT" !== instance.nodeName || "hidden" !== instance.type)) break;
			} else if (!inRootOrSingleton) if ("input" === type && "hidden" === instance.type) {
				var name = null == anyProps.name ? null : "" + anyProps.name;
				if ("hidden" === anyProps.type && instance.getAttribute("name") === name) return instance;
			} else return instance;
			else if (!instance[internalHoistableMarker]) switch (type) {
				case "meta":
					if (!instance.hasAttribute("itemprop")) break;
					return instance;
				case "link":
					name = instance.getAttribute("rel");
					if ("stylesheet" === name && instance.hasAttribute("data-precedence")) break;
					else if (name !== anyProps.rel || instance.getAttribute("href") !== (null == anyProps.href || "" === anyProps.href ? null : anyProps.href) || instance.getAttribute("crossorigin") !== (null == anyProps.crossOrigin ? null : anyProps.crossOrigin) || instance.getAttribute("title") !== (null == anyProps.title ? null : anyProps.title)) break;
					return instance;
				case "style":
					if (instance.hasAttribute("data-precedence")) break;
					return instance;
				case "script":
					name = instance.getAttribute("src");
					if ((name !== (null == anyProps.src ? null : anyProps.src) || instance.getAttribute("type") !== (null == anyProps.type ? null : anyProps.type) || instance.getAttribute("crossorigin") !== (null == anyProps.crossOrigin ? null : anyProps.crossOrigin)) && name && instance.hasAttribute("async") && !instance.hasAttribute("itemprop")) break;
					return instance;
				default: return instance;
			}
			instance = getNextHydratable(instance.nextSibling);
			if (null === instance) break;
		}
		return null;
	}
	function canHydrateTextInstance(instance, text, inRootOrSingleton) {
		if ("" === text) return null;
		for (; 3 !== instance.nodeType;) {
			if ((1 !== instance.nodeType || "INPUT" !== instance.nodeName || "hidden" !== instance.type) && !inRootOrSingleton) return null;
			instance = getNextHydratable(instance.nextSibling);
			if (null === instance) return null;
		}
		return instance;
	}
	function canHydrateHydrationBoundary(instance, inRootOrSingleton) {
		for (; 8 !== instance.nodeType;) {
			if ((1 !== instance.nodeType || "INPUT" !== instance.nodeName || "hidden" !== instance.type) && !inRootOrSingleton) return null;
			instance = getNextHydratable(instance.nextSibling);
			if (null === instance) return null;
		}
		return instance;
	}
	function isSuspenseInstancePending(instance) {
		return "$?" === instance.data || "$~" === instance.data;
	}
	function isSuspenseInstanceFallback(instance) {
		return "$!" === instance.data || "$?" === instance.data && "loading" !== instance.ownerDocument.readyState;
	}
	function registerSuspenseInstanceRetry(instance, callback) {
		var ownerDocument = instance.ownerDocument;
		if ("$~" === instance.data) instance._reactRetry = callback;
		else if ("$?" !== instance.data || "loading" !== ownerDocument.readyState) callback();
		else {
			var listener = function() {
				callback();
				ownerDocument.removeEventListener("DOMContentLoaded", listener);
			};
			ownerDocument.addEventListener("DOMContentLoaded", listener);
			instance._reactRetry = listener;
		}
	}
	function getNextHydratable(node) {
		for (; null != node; node = node.nextSibling) {
			var nodeType = node.nodeType;
			if (1 === nodeType || 3 === nodeType) break;
			if (8 === nodeType) {
				nodeType = node.data;
				if ("$" === nodeType || "$!" === nodeType || "$?" === nodeType || "$~" === nodeType || "&" === nodeType || "F!" === nodeType || "F" === nodeType) break;
				if ("/$" === nodeType || "/&" === nodeType) return null;
			}
		}
		return node;
	}
	var previousHydratableOnEnteringScopedSingleton = null;
	function getNextHydratableInstanceAfterHydrationBoundary(hydrationInstance) {
		hydrationInstance = hydrationInstance.nextSibling;
		for (var depth = 0; hydrationInstance;) {
			if (8 === hydrationInstance.nodeType) {
				var data = hydrationInstance.data;
				if ("/$" === data || "/&" === data) {
					if (0 === depth) return getNextHydratable(hydrationInstance.nextSibling);
					depth--;
				} else "$" !== data && "$!" !== data && "$?" !== data && "$~" !== data && "&" !== data || depth++;
			}
			hydrationInstance = hydrationInstance.nextSibling;
		}
		return null;
	}
	function getParentHydrationBoundary(targetInstance) {
		targetInstance = targetInstance.previousSibling;
		for (var depth = 0; targetInstance;) {
			if (8 === targetInstance.nodeType) {
				var data = targetInstance.data;
				if ("$" === data || "$!" === data || "$?" === data || "$~" === data || "&" === data) {
					if (0 === depth) return targetInstance;
					depth--;
				} else "/$" !== data && "/&" !== data || depth++;
			}
			targetInstance = targetInstance.previousSibling;
		}
		return null;
	}
	function setFocusIfFocusable(node, focusOptions) {
		function handleFocus() {
			didFocus = !0;
		}
		if (node.ownerDocument.activeElement === node) return !0;
		var didFocus = !1;
		try {
			node.ownerDocument.addEventListener("focus", handleFocus, !0), (node.focus || HTMLElement.prototype.focus).call(node, focusOptions);
		} finally {
			node.ownerDocument.removeEventListener("focus", handleFocus, !0);
		}
		return didFocus;
	}
	function requestPostPaintCallback(callback) {
		localRequestAnimationFrame(function() {
			localRequestAnimationFrame(function(time) {
				return callback(time);
			});
		});
	}
	function resolveSingletonInstance(type, props, rootContainerInstance) {
		props = getOwnerDocumentFromRootContainer(rootContainerInstance);
		switch (type) {
			case "html":
				type = props.documentElement;
				if (!type) throw Error(formatProdErrorMessage(452));
				return type;
			case "head":
				type = props.head;
				if (!type) throw Error(formatProdErrorMessage(453));
				return type;
			case "body":
				type = props.body;
				if (!type) throw Error(formatProdErrorMessage(454));
				return type;
			default: throw Error(formatProdErrorMessage(451));
		}
	}
	function releaseSingletonInstance(instance, type, props) {
		for (var propKey in props) {
			var propValue = props[propKey];
			props.hasOwnProperty(propKey) && null != propValue && setProp(instance, type, propKey, null, emptyProps, propValue);
		}
		null != props.dangerouslySetInnerHTML && (instance.textContent = "");
		instance.onclick === noop$1 && (instance.onclick = null);
		detachDeletedInstance(instance);
	}
	function clearSingletonPreambleContribution(instance) {
		for (var attributes = instance.attributes; attributes.length;) instance.removeAttributeNode(attributes[0]);
		detachDeletedInstance(instance);
	}
	var preloadPropsMap = /* @__PURE__ */ new Map();
	var preconnectsSet = /* @__PURE__ */ new Set();
	function getHoistableRoot(container) {
		if ("function" === typeof container.getRootNode) {
			var rootNode = container.getRootNode();
			if (9 === rootNode.nodeType || 11 === rootNode.nodeType) return rootNode;
		}
		return 9 === container.nodeType ? container : container.ownerDocument;
	}
	var previousDispatcher = ReactDOMSharedInternals.d;
	ReactDOMSharedInternals.d = {
		f: flushSyncWork,
		r: requestFormReset,
		D: prefetchDNS,
		C: preconnect,
		L: preload,
		m: preloadModule,
		X: preinitScript,
		S: preinitStyle,
		M: preinitModuleScript
	};
	function flushSyncWork() {
		var previousWasRendering = previousDispatcher.f(), wasRendering = flushSyncWork$1();
		return previousWasRendering || wasRendering;
	}
	function requestFormReset(form) {
		var formInst = getInstanceFromNode(form);
		null !== formInst && 5 === formInst.tag && "form" === formInst.type ? requestFormReset$1(formInst) : previousDispatcher.r(form);
	}
	var globalDocument = "undefined" === typeof document ? null : document;
	function preconnectAs(rel, href, crossOrigin) {
		var ownerDocument = globalDocument;
		if (ownerDocument && "string" === typeof href && href) {
			var limitedEscapedHref = escapeSelectorAttributeValueInsideDoubleQuotes(href);
			limitedEscapedHref = "link[rel=\"" + rel + "\"][href=\"" + limitedEscapedHref + "\"]";
			"string" === typeof crossOrigin && (limitedEscapedHref += "[crossorigin=\"" + crossOrigin + "\"]");
			preconnectsSet.has(limitedEscapedHref) || (preconnectsSet.add(limitedEscapedHref), rel = {
				rel,
				crossOrigin,
				href
			}, null === ownerDocument.querySelector(limitedEscapedHref) && (href = ownerDocument.createElement("link"), setInitialProperties(href, "link", rel), markNodeAsHoistable(href), ownerDocument.head.appendChild(href)));
		}
	}
	function prefetchDNS(href) {
		previousDispatcher.D(href);
		preconnectAs("dns-prefetch", href, null);
	}
	function preconnect(href, crossOrigin) {
		previousDispatcher.C(href, crossOrigin);
		preconnectAs("preconnect", href, crossOrigin);
	}
	function preload(href, as, options) {
		previousDispatcher.L(href, as, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && href && as) {
			var preloadSelector = "link[rel=\"preload\"][as=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(as) + "\"]";
			"image" === as ? options && options.imageSrcSet ? (preloadSelector += "[imagesrcset=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(options.imageSrcSet) + "\"]", "string" === typeof options.imageSizes && (preloadSelector += "[imagesizes=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(options.imageSizes) + "\"]")) : preloadSelector += "[href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"]" : preloadSelector += "[href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"]";
			var key = preloadSelector;
			switch (as) {
				case "style":
					key = getStyleKey(href);
					break;
				case "script": key = getScriptKey(href);
			}
			if (!(preloadPropsMap.has(key) || (href = assign({
				rel: "preload",
				href: "image" === as && options && options.imageSrcSet ? void 0 : href,
				as
			}, options), preloadPropsMap.set(key, href), null !== ownerDocument.querySelector(preloadSelector) || "style" === as && ownerDocument.querySelector(getStylesheetSelectorFromKey(key)) || "script" === as && ownerDocument.querySelector(getScriptSelectorFromKey(key))))) {
				var instance = ownerDocument.createElement("link");
				setInitialProperties(instance, "link", href);
				"style" === as && (instance[internalLoadPendingKey] = !0, instance.onload = instance.onerror = function() {
					clearPendingLoadOnNode(instance);
				});
				markNodeAsHoistable(instance);
				ownerDocument.head.appendChild(instance);
			}
		}
	}
	function preloadModule(href, options) {
		previousDispatcher.m(href, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && href) {
			var as = options && "string" === typeof options.as ? options.as : "script", preloadSelector = "link[rel=\"modulepreload\"][as=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(as) + "\"][href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"]", key = preloadSelector;
			switch (as) {
				case "audioworklet":
				case "paintworklet":
				case "serviceworker":
				case "sharedworker":
				case "worker":
				case "script": key = getScriptKey(href);
			}
			if (!preloadPropsMap.has(key) && (href = assign({
				rel: "modulepreload",
				href
			}, options), preloadPropsMap.set(key, href), null === ownerDocument.querySelector(preloadSelector))) {
				switch (as) {
					case "audioworklet":
					case "paintworklet":
					case "serviceworker":
					case "sharedworker":
					case "worker":
					case "script": if (ownerDocument.querySelector(getScriptSelectorFromKey(key))) return;
				}
				as = ownerDocument.createElement("link");
				setInitialProperties(as, "link", href);
				markNodeAsHoistable(as);
				ownerDocument.head.appendChild(as);
			}
		}
	}
	function preinitStyle(href, precedence, options) {
		previousDispatcher.S(href, precedence, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && href) {
			var styles = getResourcesFromRoot(ownerDocument).hoistableStyles, key = getStyleKey(href);
			precedence = precedence || "default";
			var resource = styles.get(key);
			if (!resource) {
				var state = {
					loading: 0,
					preload: null
				};
				if (resource = ownerDocument.querySelector(getStylesheetSelectorFromKey(key))) state.loading = 5;
				else {
					href = assign({
						rel: "stylesheet",
						href,
						"data-precedence": precedence
					}, options);
					(options = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(href, options);
					var link = resource = ownerDocument.createElement("link");
					markNodeAsHoistable(link);
					setInitialProperties(link, "link", href);
					link._p = new Promise(function(resolve, reject) {
						link.onload = resolve;
						link.onerror = reject;
					});
					link.addEventListener("load", function() {
						state.loading |= 1;
					});
					link.addEventListener("error", function() {
						state.loading |= 2;
					});
					state.loading |= 4;
					insertStylesheet(resource, precedence, ownerDocument);
				}
				resource = {
					type: "stylesheet",
					instance: resource,
					count: 1,
					state
				};
				styles.set(key, resource);
			}
		}
	}
	function preinitScript(src, options) {
		previousDispatcher.X(src, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && src) {
			var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
			resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({
				src,
				async: !0
			}, options), (options = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
				type: "script",
				instance: resource,
				count: 1,
				state: null
			}, scripts.set(key, resource));
		}
	}
	function preinitModuleScript(src, options) {
		previousDispatcher.M(src, options);
		var ownerDocument = globalDocument;
		if (ownerDocument && src) {
			var scripts = getResourcesFromRoot(ownerDocument).hoistableScripts, key = getScriptKey(src), resource = scripts.get(key);
			resource || (resource = ownerDocument.querySelector(getScriptSelectorFromKey(key)), resource || (src = assign({
				src,
				async: !0,
				type: "module"
			}, options), (options = preloadPropsMap.get(key)) && adoptPreloadPropsForScript(src, options), resource = ownerDocument.createElement("script"), markNodeAsHoistable(resource), setInitialProperties(resource, "link", src), ownerDocument.head.appendChild(resource)), resource = {
				type: "script",
				instance: resource,
				count: 1,
				state: null
			}, scripts.set(key, resource));
		}
	}
	function getResource(type, currentProps, pendingProps, currentResource) {
		var JSCompiler_inline_result = (JSCompiler_inline_result = rootInstanceStackCursor.current) ? getHoistableRoot(JSCompiler_inline_result) : null;
		if (!JSCompiler_inline_result) throw Error(formatProdErrorMessage(446));
		switch (type) {
			case "meta":
			case "title": return null;
			case "style": return "string" === typeof pendingProps.precedence && "string" === typeof pendingProps.href ? (pendingProps = getStyleKey(pendingProps.href), currentProps = getResourcesFromRoot(JSCompiler_inline_result).hoistableStyles, currentResource = currentProps.get(pendingProps), currentResource || (currentResource = {
				type: "style",
				instance: null,
				count: 0,
				state: null
			}, currentProps.set(pendingProps, currentResource)), currentResource) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			case "link":
				if ("stylesheet" === pendingProps.rel && "string" === typeof pendingProps.href && "string" === typeof pendingProps.precedence) {
					type = getStyleKey(pendingProps.href);
					var styles$268 = getResourcesFromRoot(JSCompiler_inline_result).hoistableStyles, resource$269 = styles$268.get(type);
					resource$269 || (JSCompiler_inline_result = JSCompiler_inline_result.ownerDocument || JSCompiler_inline_result, resource$269 = {
						type: "stylesheet",
						instance: null,
						count: 0,
						state: {
							loading: 0,
							preload: null
						}
					}, styles$268.set(type, resource$269), (styles$268 = JSCompiler_inline_result.querySelector(getStylesheetSelectorFromKey(type))) ? styles$268._p || (resource$269.instance = styles$268, resource$269.state.loading = 5) : (styles$268 = preloadPropsMap.get(type), styles$268 || (styles$268 = {
						rel: "preload",
						as: "style",
						href: pendingProps.href,
						crossOrigin: pendingProps.crossOrigin,
						integrity: pendingProps.integrity,
						media: pendingProps.media,
						hrefLang: pendingProps.hrefLang,
						referrerPolicy: pendingProps.referrerPolicy
					}, preloadPropsMap.set(type, styles$268)), preloadStylesheet(JSCompiler_inline_result, type, styles$268, resource$269.state)));
					if (currentProps && null === currentResource) throw Error(formatProdErrorMessage(528, ""));
					return resource$269;
				}
				if (currentProps && null !== currentResource) throw Error(formatProdErrorMessage(529, ""));
				return null;
			case "script": return currentProps = pendingProps.async, pendingProps = pendingProps.src, "string" === typeof pendingProps && currentProps && "function" !== typeof currentProps && "symbol" !== typeof currentProps ? (pendingProps = getScriptKey(pendingProps), currentProps = getResourcesFromRoot(JSCompiler_inline_result).hoistableScripts, currentResource = currentProps.get(pendingProps), currentResource || (currentResource = {
				type: "script",
				instance: null,
				count: 0,
				state: null
			}, currentProps.set(pendingProps, currentResource)), currentResource) : {
				type: "void",
				instance: null,
				count: 0,
				state: null
			};
			default: throw Error(formatProdErrorMessage(444, type));
		}
	}
	function getStyleKey(href) {
		return "href=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(href) + "\"";
	}
	function getStylesheetSelectorFromKey(key) {
		return "link[rel=\"stylesheet\"][" + key + "]";
	}
	function stylesheetPropsFromRawProps(rawProps) {
		return assign({}, rawProps, {
			"data-precedence": rawProps.precedence,
			precedence: null
		});
	}
	function preloadStylesheet(ownerDocument, key, preloadProps, state) {
		if (key = ownerDocument.querySelector("link[rel=\"preload\"][as=\"style\"][" + key + "]")) {
			if (!0 !== key[internalLoadPendingKey]) {
				state.loading = 1;
				return;
			}
		} else key = ownerDocument.createElement("link"), key[internalLoadPendingKey] = !0, key.onload = key.onerror = clearPendingLoadOnNode.bind(null, key), setInitialProperties(key, "link", preloadProps), markNodeAsHoistable(key), ownerDocument.head.appendChild(key);
		state.preload = key;
		key.addEventListener("load", function() {
			return state.loading |= 1;
		});
		key.addEventListener("error", function() {
			return state.loading |= 2;
		});
	}
	function getScriptKey(src) {
		return "[src=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(src) + "\"]";
	}
	function getScriptSelectorFromKey(key) {
		return "script[async]" + key;
	}
	function acquireResource(hoistableRoot, resource, props) {
		resource.count++;
		if (null === resource.instance) switch (resource.type) {
			case "style":
				var instance = hoistableRoot.querySelector("style[data-href~=\"" + escapeSelectorAttributeValueInsideDoubleQuotes(props.href) + "\"]");
				if (instance) return resource.instance = instance, markNodeAsHoistable(instance), instance;
				var styleProps = assign({}, props, {
					"data-href": props.href,
					"data-precedence": props.precedence,
					href: null,
					precedence: null
				});
				instance = (hoistableRoot.ownerDocument || hoistableRoot).createElement("style");
				markNodeAsHoistable(instance);
				setInitialProperties(instance, "style", styleProps);
				insertStylesheet(instance, props.precedence, hoistableRoot);
				return resource.instance = instance;
			case "stylesheet":
				styleProps = getStyleKey(props.href);
				var instance$274 = hoistableRoot.querySelector(getStylesheetSelectorFromKey(styleProps));
				if (instance$274) return resource.state.loading |= 4, resource.instance = instance$274, markNodeAsHoistable(instance$274), instance$274;
				instance = stylesheetPropsFromRawProps(props);
				(styleProps = preloadPropsMap.get(styleProps)) && adoptPreloadPropsForStylesheet(instance, styleProps);
				instance$274 = (hoistableRoot.ownerDocument || hoistableRoot).createElement("link");
				markNodeAsHoistable(instance$274);
				var linkInstance = instance$274;
				linkInstance._p = new Promise(function(resolve, reject) {
					linkInstance.onload = resolve;
					linkInstance.onerror = reject;
				});
				setInitialProperties(instance$274, "link", instance);
				resource.state.loading |= 4;
				insertStylesheet(instance$274, props.precedence, hoistableRoot);
				return resource.instance = instance$274;
			case "script":
				instance$274 = getScriptKey(props.src);
				if (styleProps = hoistableRoot.querySelector(getScriptSelectorFromKey(instance$274))) return resource.instance = styleProps, markNodeAsHoistable(styleProps), styleProps;
				instance = props;
				if (styleProps = preloadPropsMap.get(instance$274)) instance = assign({}, props), adoptPreloadPropsForScript(instance, styleProps);
				hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
				styleProps = hoistableRoot.createElement("script");
				markNodeAsHoistable(styleProps);
				setInitialProperties(styleProps, "link", instance);
				hoistableRoot.head.appendChild(styleProps);
				return resource.instance = styleProps;
			case "void": return null;
			default: throw Error(formatProdErrorMessage(443, resource.type));
		}
		else "stylesheet" === resource.type && 0 === (resource.state.loading & 4) && (instance = resource.instance, resource.state.loading |= 4, insertStylesheet(instance, props.precedence, hoistableRoot));
		return resource.instance;
	}
	function insertStylesheet(instance, precedence, root) {
		for (var nodes = root.querySelectorAll("link[rel=\"stylesheet\"][data-precedence],style[data-precedence]"), last = nodes.length ? nodes[nodes.length - 1] : null, prior = last, i = 0; i < nodes.length; i++) {
			var node = nodes[i];
			if (node.dataset.precedence === precedence) prior = node;
			else if (prior !== last) break;
		}
		prior ? prior.parentNode.insertBefore(instance, prior.nextSibling) : (precedence = 9 === root.nodeType ? root.head : root, precedence.insertBefore(instance, precedence.firstChild));
	}
	function adoptPreloadPropsForStylesheet(stylesheetProps, preloadProps) {
		stylesheetProps.crossOrigin ??= preloadProps.crossOrigin;
		stylesheetProps.referrerPolicy ??= preloadProps.referrerPolicy;
		stylesheetProps.title ??= preloadProps.title;
	}
	function adoptPreloadPropsForScript(scriptProps, preloadProps) {
		scriptProps.crossOrigin ??= preloadProps.crossOrigin;
		scriptProps.referrerPolicy ??= preloadProps.referrerPolicy;
		scriptProps.integrity ??= preloadProps.integrity;
	}
	var tagCaches = null;
	function getHydratableHoistableCache(type, keyAttribute, ownerDocument) {
		if (null === tagCaches) {
			var cache = /* @__PURE__ */ new Map();
			var caches = tagCaches = /* @__PURE__ */ new Map();
			caches.set(ownerDocument, cache);
		} else caches = tagCaches, cache = caches.get(ownerDocument), cache || (cache = /* @__PURE__ */ new Map(), caches.set(ownerDocument, cache));
		if (cache.has(type)) return cache;
		cache.set(type, null);
		ownerDocument = ownerDocument.getElementsByTagName(type);
		for (caches = 0; caches < ownerDocument.length; caches++) {
			var node = ownerDocument[caches];
			if (!(node[internalHoistableMarker] || node[internalInstanceKey] || "link" === type && "stylesheet" === node.getAttribute("rel")) && "http://www.w3.org/2000/svg" !== node.namespaceURI) {
				var nodeKey = node.getAttribute(keyAttribute) || "";
				nodeKey = type + nodeKey;
				var existing = cache.get(nodeKey);
				existing ? existing.push(node) : cache.set(nodeKey, [node]);
			}
		}
		return cache;
	}
	function mountHoistable(hoistableRoot, type, instance) {
		hoistableRoot = hoistableRoot.ownerDocument || hoistableRoot;
		hoistableRoot.head.insertBefore(instance, "title" === type ? hoistableRoot.querySelector("head > title") : null);
	}
	function isHostHoistableType(type, props, hostContext) {
		if (1 === hostContext || null != props.itemProp) return !1;
		switch (type) {
			case "meta":
			case "title": return !0;
			case "style":
				if ("string" !== typeof props.precedence || "string" !== typeof props.href || "" === props.href) break;
				return !0;
			case "link":
				if ("string" !== typeof props.rel || "string" !== typeof props.href || "" === props.href || props.onLoad || props.onError) break;
				switch (props.rel) {
					case "stylesheet": return type = props.disabled, "string" === typeof props.precedence && null == type;
					default: return !0;
				}
			case "script": if (props.async && "function" !== typeof props.async && "symbol" !== typeof props.async && !props.onLoad && !props.onError && props.src && "string" === typeof props.src) return !0;
		}
		return !1;
	}
	function maySuspendCommit(type, props) {
		return "img" === type && null != props.src && "" !== props.src && null == props.onLoad && "lazy" !== props.loading;
	}
	function preloadResource(resource) {
		return "stylesheet" === resource.type && 0 === (resource.state.loading & 3) ? !1 : !0;
	}
	function estimateImageBytes(instance) {
		return (instance.width || 100) * (instance.height || 100) * ("number" === typeof devicePixelRatio ? devicePixelRatio : 1) * .25;
	}
	function suspendInstance(state, instance) {
		"function" === typeof instance.decode && (state.imgCount++, instance.complete || (state.imgBytes += estimateImageBytes(instance), state.suspenseyImages.push(instance)), state = onUnsuspendImg.bind(state), instance.decode().then(state, state));
	}
	function suspendResource(state, hoistableRoot, resource, props) {
		if ("stylesheet" === resource.type && ("string" !== typeof props.media || !1 !== matchMedia(props.media).matches) && 0 === (resource.state.loading & 4)) {
			if (null === resource.instance) {
				var key = getStyleKey(props.href), instance = hoistableRoot.querySelector(getStylesheetSelectorFromKey(key));
				if (instance) {
					hoistableRoot = instance._p;
					null !== hoistableRoot && "object" === typeof hoistableRoot && "function" === typeof hoistableRoot.then && (state.count++, state = onUnsuspend.bind(state), hoistableRoot.then(state, state));
					resource.state.loading |= 4;
					resource.instance = instance;
					markNodeAsHoistable(instance);
					return;
				}
				instance = hoistableRoot.ownerDocument || hoistableRoot;
				props = stylesheetPropsFromRawProps(props);
				(key = preloadPropsMap.get(key)) && adoptPreloadPropsForStylesheet(props, key);
				instance = instance.createElement("link");
				markNodeAsHoistable(instance);
				var linkInstance = instance;
				linkInstance._p = new Promise(function(resolve, reject) {
					linkInstance.onload = resolve;
					linkInstance.onerror = reject;
				});
				setInitialProperties(instance, "link", props);
				resource.instance = instance;
			}
			null === state.stylesheets && (state.stylesheets = /* @__PURE__ */ new Map());
			state.stylesheets.set(resource, hoistableRoot);
			(hoistableRoot = resource.state.preload) && 0 === (resource.state.loading & 3) && (state.count++, resource = onUnsuspend.bind(state), hoistableRoot.addEventListener("load", resource), hoistableRoot.addEventListener("error", resource));
		}
	}
	var estimatedBytesWithinLimit = 0;
	function waitForCommitToBeReady(state, timeoutOffset) {
		state.stylesheets && 0 === state.count && insertSuspendedStylesheets(state, state.stylesheets);
		return 0 < state.count || 0 < state.imgCount ? function(commit) {
			var stylesheetTimer = setTimeout(function() {
				state.stylesheets && insertSuspendedStylesheets(state, state.stylesheets);
				if (state.unsuspend) {
					var unsuspend = state.unsuspend;
					state.unsuspend = null;
					unsuspend();
				}
			}, 6e4 + timeoutOffset);
			0 < state.imgBytes && 0 === estimatedBytesWithinLimit && (estimatedBytesWithinLimit = 62500 * estimateBandwidth());
			var imgTimer = setTimeout(function() {
				state.waitingForImages = !1;
				if (0 === state.count && (state.stylesheets && insertSuspendedStylesheets(state, state.stylesheets), state.unsuspend)) {
					var unsuspend = state.unsuspend;
					state.unsuspend = null;
					unsuspend();
				}
			}, (state.imgBytes > estimatedBytesWithinLimit ? 50 : 800) + timeoutOffset);
			state.unsuspend = commit;
			return function() {
				state.unsuspend = null;
				clearTimeout(stylesheetTimer);
				clearTimeout(imgTimer);
			};
		} : null;
	}
	function checkIfFullyUnsuspended(state) {
		if (0 === state.count && (0 === state.imgCount || !state.waitingForImages)) {
			if (state.stylesheets) insertSuspendedStylesheets(state, state.stylesheets);
			else if (state.unsuspend) {
				var unsuspend = state.unsuspend;
				state.unsuspend = null;
				unsuspend();
			}
		}
	}
	function onUnsuspend() {
		this.count--;
		checkIfFullyUnsuspended(this);
	}
	function onUnsuspendImg() {
		this.imgCount--;
		checkIfFullyUnsuspended(this);
	}
	var precedencesByRoot = null;
	function insertSuspendedStylesheets(state, resources) {
		state.stylesheets = null;
		null !== state.unsuspend && (state.count++, precedencesByRoot = /* @__PURE__ */ new Map(), resources.forEach(insertStylesheetIntoRoot, state), precedencesByRoot = null, onUnsuspend.call(state));
	}
	function insertStylesheetIntoRoot(root, resource) {
		if (!(resource.state.loading & 4)) {
			var precedences = precedencesByRoot.get(root);
			if (precedences) var last = precedences.get(null);
			else {
				precedences = /* @__PURE__ */ new Map();
				precedencesByRoot.set(root, precedences);
				for (var nodes = root.querySelectorAll("link[data-precedence],style[data-precedence]"), i = 0; i < nodes.length; i++) {
					var node = nodes[i];
					if ("LINK" === node.nodeName || "not all" !== node.getAttribute("media")) precedences.set(node.dataset.precedence, node), last = node;
				}
				last && precedences.set(null, last);
			}
			nodes = resource.instance;
			node = nodes.getAttribute("data-precedence");
			i = precedences.get(node) || last;
			i === last && precedences.set(null, nodes);
			precedences.set(node, nodes);
			this.count++;
			last = onUnsuspend.bind(this);
			nodes.addEventListener("load", last);
			nodes.addEventListener("error", last);
			i ? i.parentNode.insertBefore(nodes, i.nextSibling) : (root = 9 === root.nodeType ? root.head : root, root.insertBefore(nodes, root.firstChild));
			resource.state.loading |= 4;
		}
	}
	var HostTransitionContext = {
		$$typeof: REACT_CONTEXT_TYPE,
		Provider: null,
		Consumer: null,
		_currentValue: sharedNotPendingObject,
		_currentValue2: sharedNotPendingObject,
		_threadCount: 0
	};
	function FiberRootNode(containerInfo, tag, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState) {
		this.tag = 1;
		this.containerInfo = containerInfo;
		this.pingCache = this.current = this.pendingChildren = null;
		this.timeoutHandle = -1;
		this.callbackNode = this.next = this.pendingContext = this.context = this.cancelPendingCommit = null;
		this.callbackPriority = 0;
		this.expirationTimes = createLaneMap(-1);
		this.entangledLanes = this.shellSuspendCounter = this.errorRecoveryDisabledLanes = this.expiredLanes = this.warmLanes = this.pingedLanes = this.suspendedLanes = this.pendingLanes = 0;
		this.entanglements = createLaneMap(0);
		this.hiddenUpdates = createLaneMap(null);
		this.identifierPrefix = identifierPrefix;
		this.onUncaughtError = onUncaughtError;
		this.onCaughtError = onCaughtError;
		this.onRecoverableError = onRecoverableError;
		this.pooledCache = null;
		this.pooledCacheLanes = 0;
		this.formState = formState;
		this.transitionTypes = null;
		this.incompleteTransitions = /* @__PURE__ */ new Map();
	}
	function createFiberRoot(containerInfo, tag, hydrate, initialChildren, hydrationCallbacks, isStrictMode, identifierPrefix, formState, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator) {
		containerInfo = new FiberRootNode(containerInfo, tag, hydrate, identifierPrefix, onUncaughtError, onCaughtError, onRecoverableError, onDefaultTransitionIndicator, formState);
		tag = 1;
		!0 === isStrictMode && (tag |= 24);
		isStrictMode = createFiberImplClass(3, null, null, tag);
		containerInfo.current = isStrictMode;
		isStrictMode.stateNode = containerInfo;
		tag = createCache();
		tag.refCount++;
		containerInfo.pooledCache = tag;
		tag.refCount++;
		isStrictMode.memoizedState = {
			element: initialChildren,
			isDehydrated: hydrate,
			cache: tag
		};
		initializeUpdateQueue(isStrictMode);
		return containerInfo;
	}
	function getContextForSubtree(parentComponent) {
		if (!parentComponent) return emptyContextObject;
		parentComponent = emptyContextObject;
		return parentComponent;
	}
	function updateContainerImpl(rootFiber, lane, element, container, parentComponent, callback) {
		parentComponent = getContextForSubtree(parentComponent);
		null === container.context ? container.context = parentComponent : container.pendingContext = parentComponent;
		container = createUpdate(lane);
		container.payload = { element };
		callback = void 0 === callback ? null : callback;
		null !== callback && (container.callback = callback);
		element = enqueueUpdate(rootFiber, container, lane);
		null !== element && (scheduleUpdateOnFiber(element, rootFiber, lane), entangleTransitions(element, rootFiber, lane));
	}
	function markRetryLaneImpl(fiber, retryLane) {
		fiber = fiber.memoizedState;
		if (null !== fiber && null !== fiber.dehydrated) {
			var a = fiber.retryLane;
			fiber.retryLane = 0 !== a && a < retryLane ? a : retryLane;
		}
	}
	function markRetryLaneIfNotHydrated(fiber, retryLane) {
		markRetryLaneImpl(fiber, retryLane);
		(fiber = fiber.alternate) && markRetryLaneImpl(fiber, retryLane);
	}
	function attemptContinuousHydration(fiber) {
		if (13 === fiber.tag || 31 === fiber.tag) {
			var root = enqueueConcurrentRenderForLane(fiber, 67108864);
			null !== root && scheduleUpdateOnFiber(root, fiber, 67108864);
			markRetryLaneIfNotHydrated(fiber, 67108864);
		}
	}
	function attemptHydrationAtCurrentPriority(fiber) {
		if (13 === fiber.tag || 31 === fiber.tag) {
			var lane = requestUpdateLane();
			lane = getBumpedLaneForHydrationByLane(lane);
			var root = enqueueConcurrentRenderForLane(fiber, lane);
			null !== root && scheduleUpdateOnFiber(root, fiber, lane);
			markRetryLaneIfNotHydrated(fiber, lane);
		}
	}
	var _enabled = !0;
	function dispatchDiscreteEvent(domEventName, eventSystemFlags, container, nativeEvent) {
		var prevTransition = ReactSharedInternals.T;
		ReactSharedInternals.T = null;
		var previousPriority = ReactDOMSharedInternals.p;
		try {
			ReactDOMSharedInternals.p = 2, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
		} finally {
			ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
		}
	}
	function dispatchContinuousEvent(domEventName, eventSystemFlags, container, nativeEvent) {
		var prevTransition = ReactSharedInternals.T;
		ReactSharedInternals.T = null;
		var previousPriority = ReactDOMSharedInternals.p;
		try {
			ReactDOMSharedInternals.p = 8, dispatchEvent(domEventName, eventSystemFlags, container, nativeEvent);
		} finally {
			ReactDOMSharedInternals.p = previousPriority, ReactSharedInternals.T = prevTransition;
		}
	}
	function dispatchEvent(domEventName, eventSystemFlags, targetContainer, nativeEvent) {
		if (_enabled) {
			var blockedOn = findInstanceBlockingEvent(nativeEvent);
			if (null === blockedOn) dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, return_targetInst, targetContainer), clearIfContinuousEvent(domEventName, nativeEvent);
			else if (queueIfContinuousEvent(blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent)) nativeEvent.stopPropagation();
			else if (clearIfContinuousEvent(domEventName, nativeEvent), eventSystemFlags & 4 && -1 < discreteReplayableEvents.indexOf(domEventName)) {
				for (; null !== blockedOn;) {
					var fiber = getInstanceFromNode(blockedOn);
					if (null !== fiber) switch (fiber.tag) {
						case 3:
							fiber = fiber.stateNode;
							if (fiber.current.memoizedState.isDehydrated) {
								var lanes = getHighestPriorityLanes(fiber.pendingLanes);
								if (0 !== lanes) {
									var root = fiber;
									root.pendingLanes |= 2;
									for (root.entangledLanes |= 2; lanes;) {
										var lane = 1 << 31 - clz32(lanes);
										root.entanglements[1] |= lane;
										lanes &= ~lane;
									}
									ensureRootIsScheduled(fiber);
									0 === (executionContext & 6) && (workInProgressRootRenderTargetTime = now() + 500, flushSyncWorkAcrossRoots_impl(0, !1));
								}
							}
							break;
						case 31:
						case 13: root = enqueueConcurrentRenderForLane(fiber, 2), null !== root && scheduleUpdateOnFiber(root, fiber, 2), flushSyncWork$1(), markRetryLaneIfNotHydrated(fiber, 2);
					}
					fiber = findInstanceBlockingEvent(nativeEvent);
					null === fiber && dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, return_targetInst, targetContainer);
					if (fiber === blockedOn) break;
					blockedOn = fiber;
				}
				null !== blockedOn && nativeEvent.stopPropagation();
			} else dispatchEventForPluginEventSystem(domEventName, eventSystemFlags, nativeEvent, null, targetContainer);
		}
	}
	function findInstanceBlockingEvent(nativeEvent) {
		nativeEvent = getEventTarget(nativeEvent);
		return findInstanceBlockingTarget(nativeEvent);
	}
	var return_targetInst = null;
	function findInstanceBlockingTarget(targetNode) {
		return_targetInst = null;
		targetNode = getClosestInstanceFromNode(targetNode);
		if (null !== targetNode) {
			var nearestMounted = getNearestMountedFiber(targetNode);
			if (null === nearestMounted) targetNode = null;
			else {
				var tag = nearestMounted.tag;
				if (13 === tag) {
					targetNode = getSuspenseInstanceFromFiber(nearestMounted);
					if (null !== targetNode) return targetNode;
					targetNode = null;
				} else if (31 === tag) {
					targetNode = getActivityInstanceFromFiber(nearestMounted);
					if (null !== targetNode) return targetNode;
					targetNode = null;
				} else if (3 === tag) {
					if (nearestMounted.stateNode.current.memoizedState.isDehydrated) return 3 === nearestMounted.tag ? nearestMounted.stateNode.containerInfo : null;
					targetNode = null;
				} else nearestMounted !== targetNode && (targetNode = null);
			}
		}
		return_targetInst = targetNode;
		return null;
	}
	function getEventPriority(domEventName) {
		switch (domEventName) {
			case "beforetoggle":
			case "cancel":
			case "click":
			case "close":
			case "contextmenu":
			case "copy":
			case "cut":
			case "auxclick":
			case "dblclick":
			case "dragend":
			case "dragstart":
			case "drop":
			case "focusin":
			case "focusout":
			case "input":
			case "invalid":
			case "keydown":
			case "keypress":
			case "keyup":
			case "mousedown":
			case "mouseup":
			case "paste":
			case "pause":
			case "play":
			case "pointercancel":
			case "pointerdown":
			case "pointerup":
			case "ratechange":
			case "reset":
			case "seeked":
			case "submit":
			case "toggle":
			case "touchcancel":
			case "touchend":
			case "touchstart":
			case "volumechange":
			case "change":
			case "selectionchange":
			case "textInput":
			case "compositionstart":
			case "compositionend":
			case "compositionupdate":
			case "beforeblur":
			case "afterblur":
			case "beforeinput":
			case "blur":
			case "fullscreenchange":
			case "fullscreenerror":
			case "focus":
			case "hashchange":
			case "popstate":
			case "select":
			case "selectstart": return 2;
			case "drag":
			case "dragenter":
			case "dragexit":
			case "dragleave":
			case "dragover":
			case "mousemove":
			case "mouseout":
			case "mouseover":
			case "pointermove":
			case "pointerout":
			case "pointerover":
			case "resize":
			case "scroll":
			case "touchmove":
			case "wheel":
			case "mouseenter":
			case "mouseleave":
			case "pointerenter":
			case "pointerleave": return 8;
			case "message": switch (getCurrentPriorityLevel()) {
				case ImmediatePriority: return 2;
				case UserBlockingPriority: return 8;
				case NormalPriority$1:
				case LowPriority: return 32;
				case IdlePriority: return 268435456;
				default: return 32;
			}
			default: return 32;
		}
	}
	var hasScheduledReplayAttempt = !1;
	var queuedFocus = null;
	var queuedDrag = null;
	var queuedMouse = null;
	var queuedPointers = /* @__PURE__ */ new Map();
	var queuedPointerCaptures = /* @__PURE__ */ new Map();
	var queuedExplicitHydrationTargets = [];
	var discreteReplayableEvents = "mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(" ");
	function clearIfContinuousEvent(domEventName, nativeEvent) {
		switch (domEventName) {
			case "focusin":
			case "focusout":
				queuedFocus = null;
				break;
			case "dragenter":
			case "dragleave":
				queuedDrag = null;
				break;
			case "mouseover":
			case "mouseout":
				queuedMouse = null;
				break;
			case "pointerover":
			case "pointerout":
				queuedPointers.delete(nativeEvent.pointerId);
				break;
			case "gotpointercapture":
			case "lostpointercapture": queuedPointerCaptures.delete(nativeEvent.pointerId);
		}
	}
	function accumulateOrCreateContinuousQueuedReplayableEvent(existingQueuedEvent, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
		if (null === existingQueuedEvent || existingQueuedEvent.nativeEvent !== nativeEvent) return existingQueuedEvent = {
			blockedOn,
			domEventName,
			eventSystemFlags,
			nativeEvent,
			targetContainers: [targetContainer]
		}, null !== blockedOn && (blockedOn = getInstanceFromNode(blockedOn), null !== blockedOn && attemptContinuousHydration(blockedOn)), existingQueuedEvent;
		existingQueuedEvent.eventSystemFlags |= eventSystemFlags;
		blockedOn = existingQueuedEvent.targetContainers;
		null !== targetContainer && -1 === blockedOn.indexOf(targetContainer) && blockedOn.push(targetContainer);
		return existingQueuedEvent;
	}
	function queueIfContinuousEvent(blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent) {
		switch (domEventName) {
			case "focusin": return queuedFocus = accumulateOrCreateContinuousQueuedReplayableEvent(queuedFocus, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), !0;
			case "dragenter": return queuedDrag = accumulateOrCreateContinuousQueuedReplayableEvent(queuedDrag, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), !0;
			case "mouseover": return queuedMouse = accumulateOrCreateContinuousQueuedReplayableEvent(queuedMouse, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent), !0;
			case "pointerover":
				var pointerId = nativeEvent.pointerId;
				queuedPointers.set(pointerId, accumulateOrCreateContinuousQueuedReplayableEvent(queuedPointers.get(pointerId) || null, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent));
				return !0;
			case "gotpointercapture": return pointerId = nativeEvent.pointerId, queuedPointerCaptures.set(pointerId, accumulateOrCreateContinuousQueuedReplayableEvent(queuedPointerCaptures.get(pointerId) || null, blockedOn, domEventName, eventSystemFlags, targetContainer, nativeEvent)), !0;
		}
		return !1;
	}
	function attemptExplicitHydrationTarget(queuedTarget) {
		var targetInst = getClosestInstanceFromNode(queuedTarget.target);
		if (null !== targetInst) {
			var nearestMounted = getNearestMountedFiber(targetInst);
			if (null !== nearestMounted) {
				if (targetInst = nearestMounted.tag, 13 === targetInst) {
					if (targetInst = getSuspenseInstanceFromFiber(nearestMounted), null !== targetInst) {
						queuedTarget.blockedOn = targetInst;
						runWithPriority(queuedTarget.priority, function() {
							attemptHydrationAtCurrentPriority(nearestMounted);
						});
						return;
					}
				} else if (31 === targetInst) {
					if (targetInst = getActivityInstanceFromFiber(nearestMounted), null !== targetInst) {
						queuedTarget.blockedOn = targetInst;
						runWithPriority(queuedTarget.priority, function() {
							attemptHydrationAtCurrentPriority(nearestMounted);
						});
						return;
					}
				} else if (3 === targetInst && nearestMounted.stateNode.current.memoizedState.isDehydrated) {
					queuedTarget.blockedOn = 3 === nearestMounted.tag ? nearestMounted.stateNode.containerInfo : null;
					return;
				}
			}
		}
		queuedTarget.blockedOn = null;
	}
	function attemptReplayContinuousQueuedEvent(queuedEvent) {
		if (null !== queuedEvent.blockedOn) return !1;
		for (var targetContainers = queuedEvent.targetContainers; 0 < targetContainers.length;) {
			var nextBlockedOn = findInstanceBlockingEvent(queuedEvent.nativeEvent);
			if (null === nextBlockedOn) {
				nextBlockedOn = queuedEvent.nativeEvent;
				var nativeEventClone = new nextBlockedOn.constructor(nextBlockedOn.type, nextBlockedOn);
				currentReplayingEvent = nativeEventClone;
				nextBlockedOn.target.dispatchEvent(nativeEventClone);
				currentReplayingEvent = null;
			} else return targetContainers = getInstanceFromNode(nextBlockedOn), null !== targetContainers && attemptContinuousHydration(targetContainers), queuedEvent.blockedOn = nextBlockedOn, !1;
			targetContainers.shift();
		}
		return !0;
	}
	function attemptReplayContinuousQueuedEventInMap(queuedEvent, key, map) {
		attemptReplayContinuousQueuedEvent(queuedEvent) && map.delete(key);
	}
	function replayUnblockedEvents() {
		hasScheduledReplayAttempt = !1;
		null !== queuedFocus && attemptReplayContinuousQueuedEvent(queuedFocus) && (queuedFocus = null);
		null !== queuedDrag && attemptReplayContinuousQueuedEvent(queuedDrag) && (queuedDrag = null);
		null !== queuedMouse && attemptReplayContinuousQueuedEvent(queuedMouse) && (queuedMouse = null);
		queuedPointers.forEach(attemptReplayContinuousQueuedEventInMap);
		queuedPointerCaptures.forEach(attemptReplayContinuousQueuedEventInMap);
	}
	function scheduleCallbackIfUnblocked(queuedEvent, unblocked) {
		queuedEvent.blockedOn === unblocked && (queuedEvent.blockedOn = null, hasScheduledReplayAttempt || (hasScheduledReplayAttempt = !0, Scheduler.unstable_scheduleCallback(Scheduler.unstable_NormalPriority, replayUnblockedEvents)));
	}
	var lastScheduledReplayQueue = null;
	function scheduleReplayQueueIfNeeded(formReplayingQueue) {
		lastScheduledReplayQueue !== formReplayingQueue && (lastScheduledReplayQueue = formReplayingQueue, Scheduler.unstable_scheduleCallback(Scheduler.unstable_NormalPriority, function() {
			lastScheduledReplayQueue === formReplayingQueue && (lastScheduledReplayQueue = null);
			for (var i = 0; i < formReplayingQueue.length; i += 3) {
				var form = formReplayingQueue[i], submitterOrAction = formReplayingQueue[i + 1], formData = formReplayingQueue[i + 2];
				if ("function" !== typeof submitterOrAction) if (null === findInstanceBlockingTarget(submitterOrAction || form)) continue;
				else break;
				var formInst = getInstanceFromNode(form);
				null !== formInst && (formReplayingQueue.splice(i, 3), i -= 3, startHostTransition(formInst, {
					pending: !0,
					data: formData,
					method: form.method,
					action: submitterOrAction
				}, submitterOrAction, formData));
			}
		}));
	}
	function retryIfBlockedOn(unblocked) {
		function unblock(queuedEvent) {
			return scheduleCallbackIfUnblocked(queuedEvent, unblocked);
		}
		null !== queuedFocus && scheduleCallbackIfUnblocked(queuedFocus, unblocked);
		null !== queuedDrag && scheduleCallbackIfUnblocked(queuedDrag, unblocked);
		null !== queuedMouse && scheduleCallbackIfUnblocked(queuedMouse, unblocked);
		queuedPointers.forEach(unblock);
		queuedPointerCaptures.forEach(unblock);
		for (var i = 0; i < queuedExplicitHydrationTargets.length; i++) {
			var queuedTarget = queuedExplicitHydrationTargets[i];
			queuedTarget.blockedOn === unblocked && (queuedTarget.blockedOn = null);
		}
		for (; 0 < queuedExplicitHydrationTargets.length && (i = queuedExplicitHydrationTargets[0], null === i.blockedOn);) attemptExplicitHydrationTarget(i), null === i.blockedOn && queuedExplicitHydrationTargets.shift();
		i = (unblocked.ownerDocument || unblocked).$$reactFormReplay;
		if (null != i) for (queuedTarget = 0; queuedTarget < i.length; queuedTarget += 3) {
			var form = i[queuedTarget], submitterOrAction = i[queuedTarget + 1], formProps = form[internalPropsKey] || null;
			if ("function" === typeof submitterOrAction) formProps || scheduleReplayQueueIfNeeded(i);
			else if (formProps) {
				var action = null;
				if (submitterOrAction && submitterOrAction.hasAttribute("formAction")) {
					if (form = submitterOrAction, formProps = submitterOrAction[internalPropsKey] || null) action = formProps.formAction;
					else if (null !== findInstanceBlockingTarget(form)) continue;
				} else action = formProps.action;
				"function" === typeof action ? i[queuedTarget + 1] = action : (i.splice(queuedTarget, 3), queuedTarget -= 3);
				scheduleReplayQueueIfNeeded(i);
			}
		}
	}
	function defaultOnDefaultTransitionIndicator() {
		function handleNavigate(event) {
			event.canIntercept && "react-transition" === event.info && event.intercept({
				handler: function() {
					return new Promise(function(resolve) {
						return pendingResolve = resolve;
					});
				},
				focusReset: "manual",
				scroll: "manual"
			});
		}
		function handleNavigateComplete() {
			null !== pendingResolve && (pendingResolve(), pendingResolve = null);
			isCancelled || setTimeout(startFakeNavigation, 20);
		}
		function startFakeNavigation() {
			if (!isCancelled && !navigation.transition) {
				var currentEntry = navigation.currentEntry;
				currentEntry && null != currentEntry.url && navigation.navigate(currentEntry.url, {
					state: currentEntry.getState(),
					info: "react-transition",
					history: "replace"
				});
			}
		}
		if ("object" === typeof navigation) {
			var isCancelled = !1, pendingResolve = null;
			navigation.addEventListener("navigate", handleNavigate);
			navigation.addEventListener("navigatesuccess", handleNavigateComplete);
			navigation.addEventListener("navigateerror", handleNavigateComplete);
			setTimeout(startFakeNavigation, 100);
			return function() {
				isCancelled = !0;
				navigation.removeEventListener("navigate", handleNavigate);
				navigation.removeEventListener("navigatesuccess", handleNavigateComplete);
				navigation.removeEventListener("navigateerror", handleNavigateComplete);
				null !== pendingResolve && (pendingResolve(), pendingResolve = null);
			};
		}
	}
	function ReactDOMRoot(internalRoot) {
		this._internalRoot = internalRoot;
	}
	ReactDOMHydrationRoot.prototype.render = ReactDOMRoot.prototype.render = function(children) {
		var root = this._internalRoot;
		if (null === root) throw Error(formatProdErrorMessage(409));
		updateContainerImpl(root.current, requestUpdateLane(), children, root, null, null);
	};
	ReactDOMHydrationRoot.prototype.unmount = ReactDOMRoot.prototype.unmount = function() {
		var root = this._internalRoot;
		if (null !== root) {
			this._internalRoot = null;
			var container = root.containerInfo;
			updateContainerImpl(root.current, 2, null, root, null, null);
			flushSyncWork$1();
			container[internalContainerInstanceKey] = null;
		}
	};
	function ReactDOMHydrationRoot(internalRoot) {
		this._internalRoot = internalRoot;
	}
	ReactDOMHydrationRoot.prototype.unstable_scheduleHydration = function(target) {
		if (target) {
			var updatePriority = resolveUpdatePriority();
			target = {
				blockedOn: null,
				target,
				priority: updatePriority
			};
			for (var i = 0; i < queuedExplicitHydrationTargets.length && 0 !== updatePriority && updatePriority < queuedExplicitHydrationTargets[i].priority; i++);
			queuedExplicitHydrationTargets.splice(i, 0, target);
			0 === i && attemptExplicitHydrationTarget(target);
		}
	};
	var isomorphicReactPackageVersion$jscomp$inline_2043 = React.version;
	if ("19.3.1" !== isomorphicReactPackageVersion$jscomp$inline_2043) throw Error(formatProdErrorMessage(527, isomorphicReactPackageVersion$jscomp$inline_2043, "19.3.1"));
	ReactDOMSharedInternals.findDOMNode = function(componentOrElement) {
		var fiber = componentOrElement._reactInternals;
		if (void 0 === fiber) {
			if ("function" === typeof componentOrElement.render) throw Error(formatProdErrorMessage(188));
			componentOrElement = Object.keys(componentOrElement).join(",");
			throw Error(formatProdErrorMessage(268, componentOrElement));
		}
		componentOrElement = findCurrentFiberUsingSlowPath(fiber);
		componentOrElement = null !== componentOrElement ? findCurrentHostFiberImpl(componentOrElement) : null;
		componentOrElement = null === componentOrElement ? null : componentOrElement.stateNode;
		return componentOrElement;
	};
	var internals$jscomp$inline_2586 = {
		bundleType: 0,
		version: "19.3.1",
		rendererPackageName: "react-dom",
		currentDispatcherRef: ReactSharedInternals,
		reconcilerVersion: "19.3.1"
	};
	if ("undefined" !== typeof __REACT_DEVTOOLS_GLOBAL_HOOK__) {
		var hook$jscomp$inline_2587 = __REACT_DEVTOOLS_GLOBAL_HOOK__;
		if (!hook$jscomp$inline_2587.isDisabled && hook$jscomp$inline_2587.supportsFiber) try {
			rendererID = hook$jscomp$inline_2587.inject(internals$jscomp$inline_2586), injectedHook = hook$jscomp$inline_2587;
		} catch (err) {}
	}
	exports.createRoot = function(container, options) {
		if (!isValidContainer(container)) throw Error(formatProdErrorMessage(299));
		var isStrictMode = !1, identifierPrefix = "", onUncaughtError = defaultOnUncaughtError, onCaughtError = defaultOnCaughtError, onRecoverableError = defaultOnRecoverableError;
		null !== options && void 0 !== options && (!0 === options.unstable_strictMode && (isStrictMode = !0), void 0 !== options.identifierPrefix && (identifierPrefix = options.identifierPrefix), void 0 !== options.onUncaughtError && (onUncaughtError = options.onUncaughtError), void 0 !== options.onCaughtError && (onCaughtError = options.onCaughtError), void 0 !== options.onRecoverableError && (onRecoverableError = options.onRecoverableError));
		options = createFiberRoot(container, 1, !1, null, null, isStrictMode, identifierPrefix, null, onUncaughtError, onCaughtError, onRecoverableError, defaultOnDefaultTransitionIndicator);
		container[internalContainerInstanceKey] = options.current;
		listenToAllSupportedEvents(container);
		return new ReactDOMRoot(options);
	};
}));
// node_modules/react-dom/client.js
var require_client = /* @__PURE__ */ __commonJSMin(((exports, module) => {
	function checkDCE() {
		if (typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === "undefined" || typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE !== "function") return;
		try {
			__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(checkDCE);
		} catch (err) {
			console.error(err);
		}
	}
	checkDCE();
	module.exports = require_react_dom_client_production();
}));
// node_modules/lucide-react/dist/esm/shared/src/utils/toKebabCase.mjs
var toKebabCase = (value) => (value.match(/\d+[xX]\d+|[A-Z]?[a-z]+|[A-Z]|\d+/g) ?? []).join("-").toLowerCase();
// node_modules/lucide-react/dist/esm/shared/src/utils/toLucideIconData.mjs
function toLucideIconData(iconName, iconNode, aliases = []) {
	if (iconNode == null) throw new Error("[lucide]: iconNode is required when icon name is used");
	return {
		name: toKebabCase(iconName),
		size: 24,
		node: iconNode,
		...aliases.length > 0 ? { aliases } : {}
	};
}
// node_modules/lucide-react/dist/esm/shared/src/utils/toCamelCase.mjs
var toCamelCase = (string) => {
	let out = "";
	let upperNext = false;
	for (const ch of string) {
		if (ch === "-" || ch === "_" || ch <= " ") {
			upperNext = out.length > 0;
			continue;
		}
		if (out.length === 0) out += ch.toLowerCase();
		else out += upperNext ? ch.toUpperCase() : ch;
		upperNext = false;
	}
	return out;
};
// node_modules/lucide-react/dist/esm/shared/src/utils/toPascalCase.mjs
var toPascalCase = (string) => {
	const camelCase = toCamelCase(string);
	return camelCase.charAt(0).toUpperCase() + camelCase.slice(1);
};
// node_modules/lucide-react/dist/esm/shared/src/utils/mergeClasses.mjs
var mergeClasses = (...classes) => {
	const tokens = /* @__PURE__ */ new Set();
	for (const cls of classes) {
		if (typeof cls !== "string") continue;
		for (const token of cls.split(/\s+/)) if (token) tokens.add(token);
	}
	return [...tokens].join(" ");
};
// node_modules/lucide-react/dist/esm/shared/src/build/defaultAttributes.mjs
var defaultAttributes = {
	xmlns: "http://www.w3.org/2000/svg",
	width: 24,
	height: 24,
	viewBox: "0 0 24 24",
	fill: "none",
	stroke: "currentColor",
	"stroke-width": 2,
	"stroke-linecap": "round",
	"stroke-linejoin": "round"
};
// node_modules/lucide-react/dist/esm/shared/src/build/buildLucideIconNode.mjs
function isDefined(value) {
	return value !== null && value !== void 0;
}
function buildLucideIconNode(icon, params = {}) {
	const attributeNames = params.attributeNames ?? {};
	const getAttributeName = (attributeName) => attributeNames[attributeName] ?? attributeName;
	const viewBoxWidth = icon.size ?? icon.width ?? defaultAttributes["width"];
	const viewBoxHeight = icon.size ?? icon.height ?? defaultAttributes["height"];
	const aliasClassNames = icon.aliases?.filter((alias) => typeof alias === "string" && alias.trim() !== "").map((alias) => `lucide-${alias}`) ?? [];
	const iconClassNames = [...icon.name ? [`lucide-${icon.name}`] : [], ...aliasClassNames];
	const classNamesFromClassName = params.className?.split(" ").filter(Boolean) ?? [];
	const className = params.includeDefaultClasses === false ? mergeClasses(...classNamesFromClassName) : mergeClasses("lucide", ...iconClassNames, ...classNamesFromClassName);
	let calculatedStrokeWidth = params.strokeWidth ?? defaultAttributes["stroke-width"];
	if (params.absoluteStrokeWidth) {
		const scaled = Number(calculatedStrokeWidth) * Number(icon.size ?? icon.width ?? defaultAttributes["width"]) / Number(params.size ?? params.width ?? defaultAttributes["width"]);
		if (Number.isFinite(scaled)) calculatedStrokeWidth = scaled;
	}
	return [
		"svg",
		{
			...Object.entries(defaultAttributes).reduce((attrs, [attrName, value]) => {
				attrs[getAttributeName(attrName)] = value;
				return attrs;
			}, {}),
			..."color" in params && params.color && { [getAttributeName("stroke")]: params.color },
			..."size" in params && isDefined(params.size) && {
				[getAttributeName("width")]: params.size,
				[getAttributeName("height")]: params.size
			},
			..."width" in params && isDefined(params.width) && { [getAttributeName("width")]: params.width },
			..."height" in params && isDefined(params.height) && { [getAttributeName("height")]: params.height },
			[getAttributeName("stroke-width")]: calculatedStrokeWidth,
			...className && { [getAttributeName("class")]: className },
			[getAttributeName("viewBox")]: `0 0 ${viewBoxWidth} ${viewBoxHeight}`,
			...params.hasA11yProp === false ? { [getAttributeName("aria-hidden")]: "true" } : {},
			..."attributes" in params && params.attributes
		},
		icon.node.map((child) => {
			const [name, attrs, children] = child;
			const nextAttrs = params.nonScalingStroke ? {
				[getAttributeName("vector-effect")]: "non-scaling-stroke",
				...attrs
			} : attrs;
			return children ? [
				name,
				nextAttrs,
				children
			] : [name, nextAttrs];
		})
	];
}
// node_modules/lucide-react/dist/esm/shared/src/build/buildLucideIconForReact.mjs
function buildLucideIconForReact(icon, params = {}) {
	return buildLucideIconNode(icon, {
		...params,
		attributeNames: {
			...params.attributeNames,
			class: "className",
			"stroke-width": "strokeWidth",
			"stroke-linecap": "strokeLinecap",
			"stroke-linejoin": "strokeLinejoin",
			"vector-effect": "vectorEffect"
		}
	});
}
// node_modules/lucide-react/dist/esm/shared/src/utils/hasA11yProp.mjs
var hasA11yProp = (props) => {
	if (props == null || typeof props !== "object") return false;
	for (const prop in props) if (Object.prototype.hasOwnProperty.call(props, prop) && (prop.startsWith("aria-") || prop === "role" || prop === "title") && props[prop] != null) return true;
	return false;
};
// node_modules/lucide-react/dist/esm/context.mjs
var import_react = require_react();
var LucideContext = import_react.createContext({});
var useLucideContext = () => import_react.useContext(LucideContext);
// node_modules/lucide-react/dist/esm/Icon.mjs
/**
* @license lucide-react v1.94.0 - ISC
*
* This source code is licensed under the ISC license.
* See the LICENSE file in the root directory of this source tree.
*/
var Icon = import_react.forwardRef(({ color, size, width, height, strokeWidth, absoluteStrokeWidth, nonScalingStroke, className = "", children, iconNode = [], icon = {
	node: iconNode,
	aliases: [],
	size: 24
}, ...rest }, ref) => {
	const { size: contextSize = 24, strokeWidth: contextStrokeWidth = 2, absoluteStrokeWidth: contextAbsoluteStrokeWidth = false, nonScalingStroke: contextNonScalingStroke = false, color: contextColor = "currentColor", className: contextClass = "" } = useLucideContext() ?? {};
	const hasAccessibleProp = hasA11yProp(rest);
	const [name, svgAttributes, builtIconNode = []] = buildLucideIconForReact(icon, {
		color: color ?? contextColor,
		width: width ?? size ?? contextSize,
		height: height ?? size ?? contextSize,
		strokeWidth: strokeWidth ?? contextStrokeWidth,
		absoluteStrokeWidth: absoluteStrokeWidth ?? contextAbsoluteStrokeWidth,
		nonScalingStroke: nonScalingStroke ?? contextNonScalingStroke,
		className: mergeClasses(contextClass, className),
		hasA11yProp: hasAccessibleProp,
		attributes: rest
	});
	return import_react.createElement(name, {
		ref,
		...svgAttributes
	}, [...builtIconNode.map(([tag, attrs]) => import_react.createElement(tag, attrs)), ...Array.isArray(children) ? children : [children]]);
});
// node_modules/lucide-react/dist/esm/createLucideIcon.mjs
function createLucideIcon(iconDataOrName, iconNode = [], aliases = []) {
	const iconData = typeof iconDataOrName === "string" ? toLucideIconData(iconDataOrName, iconNode, aliases) : iconDataOrName;
	const Component = import_react.forwardRef(({ className, ...props }, ref) => import_react.createElement(Icon, {
		ref,
		icon: iconData,
		className,
		...props
	}));
	if (iconData.name) Component.displayName = toPascalCase(iconData.name);
	return Component;
}
// node_modules/lucide-react/dist/esm/icons/activity.mjs
var __iconData$32 = {
	name: "activity",
	size: 24,
	node: [["path", {
		d: "M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2",
		key: "169zse"
	}]]
};
__iconData$32.node;
var Activity = createLucideIcon(__iconData$32);
// node_modules/lucide-react/dist/esm/icons/arrow-right.mjs
var __iconData$31 = {
	name: "arrow-right",
	size: 24,
	node: [["path", {
		d: "M5 12h14",
		key: "1ays0h"
	}], ["path", {
		d: "m12 5 7 7-7 7",
		key: "xquz4c"
	}]]
};
__iconData$31.node;
var ArrowRight = createLucideIcon(__iconData$31);
// node_modules/lucide-react/dist/esm/icons/arrow-up.mjs
var __iconData$30 = {
	name: "arrow-up",
	size: 24,
	node: [["path", {
		d: "m5 12 7-7 7 7",
		key: "hav0vg"
	}], ["path", {
		d: "M12 19V5",
		key: "x0mq9r"
	}]]
};
__iconData$30.node;
var ArrowUp = createLucideIcon(__iconData$30);
// node_modules/lucide-react/dist/esm/icons/check.mjs
var __iconData$29 = {
	name: "check",
	size: 24,
	node: [["path", {
		d: "M20 6 9 17l-5-5",
		key: "1gmf2c"
	}]]
};
__iconData$29.node;
var Check = createLucideIcon(__iconData$29);
// node_modules/lucide-react/dist/esm/icons/code-xml.mjs
var __iconData$28 = {
	name: "code-xml",
	size: 24,
	node: [
		["path", {
			d: "m18 16 4-4-4-4",
			key: "1inbqp"
		}],
		["path", {
			d: "m6 8-4 4 4 4",
			key: "15zrgr"
		}],
		["path", {
			d: "m14.5 4-5 16",
			key: "e7oirm"
		}]
	],
	aliases: ["code-2"]
};
__iconData$28.node;
var CodeXml = createLucideIcon(__iconData$28);
// node_modules/lucide-react/dist/esm/icons/copy.mjs
var __iconData$27 = {
	name: "copy",
	size: 24,
	node: [["rect", {
		width: "14",
		height: "14",
		x: "8",
		y: "8",
		rx: "2",
		ry: "2",
		key: "17jyea"
	}], ["path", {
		d: "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2",
		key: "zix9uf"
	}]]
};
__iconData$27.node;
var Copy = createLucideIcon(__iconData$27);
// node_modules/lucide-react/dist/esm/icons/database.mjs
var __iconData$26 = {
	name: "database",
	size: 24,
	node: [
		["ellipse", {
			cx: "12",
			cy: "5",
			rx: "9",
			ry: "3",
			key: "msslwz"
		}],
		["path", {
			d: "M3 5v14a9 3 0 0 0 18 0V5",
			key: "aqi0yr"
		}],
		["path", {
			d: "M3 12a9 3 0 0 0 18 0",
			key: "115u2b"
		}]
	]
};
__iconData$26.node;
var Database = createLucideIcon(__iconData$26);
// node_modules/lucide-react/dist/esm/icons/download.mjs
var __iconData$25 = {
	name: "download",
	size: 24,
	node: [
		["path", {
			d: "M12 15V3",
			key: "m9g1x1"
		}],
		["path", {
			d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
			key: "ih7n3h"
		}],
		["path", {
			d: "m7 10 5 5 5-5",
			key: "brsn70"
		}]
	]
};
__iconData$25.node;
var Download = createLucideIcon(__iconData$25);
// node_modules/lucide-react/dist/esm/icons/external-link.mjs
var __iconData$24 = {
	name: "external-link",
	size: 24,
	node: [
		["path", {
			d: "M15 3h6v6",
			key: "1q9fwt"
		}],
		["path", {
			d: "M10 14 21 3",
			key: "gplh6r"
		}],
		["path", {
			d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",
			key: "a6xqqp"
		}]
	]
};
__iconData$24.node;
var ExternalLink = createLucideIcon(__iconData$24);
// node_modules/lucide-react/dist/esm/icons/eye-off.mjs
var __iconData$23 = {
	name: "eye-off",
	size: 24,
	node: [
		["path", {
			d: "M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.8 10.8 0 0 1-1.444 2.49",
			key: "sschsj"
		}],
		["path", {
			d: "M14.084 14.158a3 3 0 0 1-4.242-4.242",
			key: "151rxh"
		}],
		["path", {
			d: "M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143",
			key: "13bj9a"
		}],
		["path", {
			d: "m2 2 20 20",
			key: "1ooewy"
		}]
	]
};
__iconData$23.node;
var EyeOff = createLucideIcon(__iconData$23);
// node_modules/lucide-react/dist/esm/icons/eye.mjs
var __iconData$22 = {
	name: "eye",
	size: 24,
	node: [["path", {
		d: "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",
		key: "1nclc0"
	}], ["circle", {
		cx: "12",
		cy: "12",
		r: "3",
		key: "1v7zrd"
	}]]
};
__iconData$22.node;
var Eye = createLucideIcon(__iconData$22);
// node_modules/lucide-react/dist/esm/icons/fast-forward.mjs
var __iconData$21 = {
	name: "fast-forward",
	size: 24,
	node: [["path", {
		d: "M12 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 12 18z",
		key: "b19h5q"
	}], ["path", {
		d: "M2 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 2 18z",
		key: "h7h5ge"
	}]]
};
__iconData$21.node;
var FastForward = createLucideIcon(__iconData$21);
// node_modules/lucide-react/dist/esm/icons/file-code-corner.mjs
var __iconData$20 = {
	name: "file-code-corner",
	size: 24,
	node: [
		["path", {
			d: "M4 12.15V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.706.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2h-3.35",
			key: "1wthlu"
		}],
		["path", {
			d: "M14 2v5a1 1 0 0 0 1 1h5",
			key: "wfsgrz"
		}],
		["path", {
			d: "m5 16-3 3 3 3",
			key: "331omg"
		}],
		["path", {
			d: "m9 22 3-3-3-3",
			key: "lsp7cz"
		}]
	],
	aliases: ["file-code-2"]
};
__iconData$20.node;
var FileCodeCorner = createLucideIcon(__iconData$20);
// node_modules/lucide-react/dist/esm/icons/folder-plus.mjs
var __iconData$19 = {
	name: "folder-plus",
	size: 24,
	node: [
		["path", {
			d: "M12 10v6",
			key: "1bos4e"
		}],
		["path", {
			d: "M9 13h6",
			key: "1uhe8q"
		}],
		["path", {
			d: "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
			key: "1kt360"
		}]
	]
};
__iconData$19.node;
var FolderPlus = createLucideIcon(__iconData$19);
// node_modules/lucide-react/dist/esm/icons/folder.mjs
var __iconData$18 = {
	name: "folder",
	size: 24,
	node: [["path", {
		d: "M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z",
		key: "1kt360"
	}]]
};
__iconData$18.node;
var Folder = createLucideIcon(__iconData$18);
// node_modules/lucide-react/dist/esm/icons/git-branch.mjs
var __iconData$17 = {
	name: "git-branch",
	size: 24,
	node: [
		["path", {
			d: "M15 6a9 9 0 0 0-9 9V3",
			key: "1cii5b"
		}],
		["circle", {
			cx: "18",
			cy: "6",
			r: "3",
			key: "1h7g24"
		}],
		["circle", {
			cx: "6",
			cy: "18",
			r: "3",
			key: "fqmcym"
		}]
	]
};
__iconData$17.node;
var GitBranch = createLucideIcon(__iconData$17);
// node_modules/lucide-react/dist/esm/icons/git-fork.mjs
var __iconData$16 = {
	name: "git-fork",
	size: 24,
	node: [
		["circle", {
			cx: "12",
			cy: "18",
			r: "3",
			key: "1mpf1b"
		}],
		["circle", {
			cx: "6",
			cy: "6",
			r: "3",
			key: "1lh9wr"
		}],
		["circle", {
			cx: "18",
			cy: "6",
			r: "3",
			key: "1h7g24"
		}],
		["path", {
			d: "M18 9v2c0 .6-.4 1-1 1H7c-.6 0-1-.4-1-1V9",
			key: "1uq4wg"
		}],
		["path", {
			d: "M12 12v3",
			key: "158kv8"
		}]
	]
};
__iconData$16.node;
var GitFork = createLucideIcon(__iconData$16);
// node_modules/lucide-react/dist/esm/icons/layers.mjs
var __iconData$15 = {
	name: "layers",
	size: 24,
	node: [
		["path", {
			d: "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z",
			key: "zw3jo"
		}],
		["path", {
			d: "M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12",
			key: "1wduqc"
		}],
		["path", {
			d: "M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17",
			key: "kqbvx6"
		}]
	],
	aliases: ["layers-3"]
};
__iconData$15.node;
var Layers = createLucideIcon(__iconData$15);
// node_modules/lucide-react/dist/esm/icons/log-out.mjs
var __iconData$14 = {
	name: "log-out",
	size: 24,
	node: [
		["path", {
			d: "m16 17 5-5-5-5",
			key: "1bji2h"
		}],
		["path", {
			d: "M21 12H9",
			key: "dn1m92"
		}],
		["path", {
			d: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4",
			key: "1uf3rs"
		}]
	]
};
__iconData$14.node;
var LogOut = createLucideIcon(__iconData$14);
// node_modules/lucide-react/dist/esm/icons/menu.mjs
var __iconData$13 = {
	name: "menu",
	size: 24,
	node: [
		["path", {
			d: "M4 5h16",
			key: "1tepv9"
		}],
		["path", {
			d: "M4 12h16",
			key: "1lakjw"
		}],
		["path", {
			d: "M4 19h16",
			key: "1djgab"
		}]
	]
};
__iconData$13.node;
var Menu = createLucideIcon(__iconData$13);
// node_modules/lucide-react/dist/esm/icons/message-square.mjs
var __iconData$12 = {
	name: "message-square",
	size: 24,
	node: [["path", {
		d: "M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z",
		key: "18887p"
	}]]
};
__iconData$12.node;
var MessageSquare = createLucideIcon(__iconData$12);
// node_modules/lucide-react/dist/esm/icons/monitor.mjs
var __iconData$11 = {
	name: "monitor",
	size: 24,
	node: [
		["rect", {
			width: "20",
			height: "14",
			x: "2",
			y: "3",
			rx: "2",
			key: "48i651"
		}],
		["line", {
			x1: "8",
			x2: "16",
			y1: "21",
			y2: "21",
			key: "1svkeh"
		}],
		["line", {
			x1: "12",
			x2: "12",
			y1: "17",
			y2: "21",
			key: "vw1qmm"
		}]
	]
};
__iconData$11.node;
var Monitor = createLucideIcon(__iconData$11);
// node_modules/lucide-react/dist/esm/icons/pause.mjs
var __iconData$10 = {
	name: "pause",
	size: 24,
	node: [["rect", {
		x: "14",
		y: "3",
		width: "5",
		height: "18",
		rx: "1",
		key: "kaeet6"
	}], ["rect", {
		x: "5",
		y: "3",
		width: "5",
		height: "18",
		rx: "1",
		key: "1wsw3u"
	}]]
};
__iconData$10.node;
var Pause = createLucideIcon(__iconData$10);
// node_modules/lucide-react/dist/esm/icons/play.mjs
var __iconData$9 = {
	name: "play",
	size: 24,
	node: [["path", {
		d: "M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",
		key: "10ikf1"
	}]]
};
__iconData$9.node;
var Play = createLucideIcon(__iconData$9);
// node_modules/lucide-react/dist/esm/icons/refresh-cw.mjs
var __iconData$8 = {
	name: "refresh-cw",
	size: 24,
	node: [
		["path", {
			d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8",
			key: "v9h5vc"
		}],
		["path", {
			d: "M21 3v5h-5",
			key: "1q7to0"
		}],
		["path", {
			d: "M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16",
			key: "3uifl3"
		}],
		["path", {
			d: "M8 16H3v5",
			key: "1cv678"
		}]
	]
};
__iconData$8.node;
var RefreshCw = createLucideIcon(__iconData$8);
// node_modules/lucide-react/dist/esm/icons/rotate-ccw.mjs
var __iconData$7 = {
	name: "rotate-ccw",
	size: 24,
	node: [["path", {
		d: "M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",
		key: "1357e3"
	}], ["path", {
		d: "M3 3v5h5",
		key: "1xhq8a"
	}]]
};
__iconData$7.node;
var RotateCcw = createLucideIcon(__iconData$7);
// node_modules/lucide-react/dist/esm/icons/search.mjs
var __iconData$6 = {
	name: "search",
	size: 24,
	node: [["path", {
		d: "m21 21-4.34-4.34",
		key: "14j7rj"
	}], ["circle", {
		cx: "11",
		cy: "11",
		r: "8",
		key: "4ej97u"
	}]]
};
__iconData$6.node;
var Search = createLucideIcon(__iconData$6);
// node_modules/lucide-react/dist/esm/icons/smartphone.mjs
var __iconData$5 = {
	name: "smartphone",
	size: 24,
	node: [["rect", {
		x: "6",
		y: "2",
		width: "12",
		height: "20",
		rx: "2",
		ry: "2",
		key: "681lq1"
	}], ["path", {
		d: "M12 18h.01",
		key: "mhygvu"
	}]]
};
__iconData$5.node;
var Smartphone = createLucideIcon(__iconData$5);
// node_modules/lucide-react/dist/esm/icons/step-forward.mjs
var __iconData$4 = {
	name: "step-forward",
	size: 24,
	node: [["path", {
		d: "M10.029 4.285A2 2 0 0 0 7 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z",
		key: "1ystz2"
	}], ["path", {
		d: "M3 4v16",
		key: "1ph11n"
	}]]
};
__iconData$4.node;
var StepForward = createLucideIcon(__iconData$4);
// node_modules/lucide-react/dist/esm/icons/terminal.mjs
var __iconData$3 = {
	name: "terminal",
	size: 24,
	node: [["path", {
		d: "M12 19h8",
		key: "baeox8"
	}], ["path", {
		d: "m4 17 6-6-6-6",
		key: "1yngyt"
	}]]
};
__iconData$3.node;
var Terminal = createLucideIcon(__iconData$3);
// node_modules/lucide-react/dist/esm/icons/upload.mjs
var __iconData$2 = {
	name: "upload",
	size: 24,
	node: [
		["path", {
			d: "M12 3v12",
			key: "1x0j5s"
		}],
		["path", {
			d: "m17 8-5-5-5 5",
			key: "7q97r8"
		}],
		["path", {
			d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",
			key: "ih7n3h"
		}]
	]
};
__iconData$2.node;
var Upload = createLucideIcon(__iconData$2);
// node_modules/lucide-react/dist/esm/icons/x.mjs
var __iconData$1 = {
	name: "x",
	size: 24,
	node: [["path", {
		d: "M18 6 6 18",
		key: "1bl5f8"
	}], ["path", {
		d: "m6 6 12 12",
		key: "d8bk6v"
	}]]
};
__iconData$1.node;
var X = createLucideIcon(__iconData$1);
// node_modules/lucide-react/dist/esm/icons/zap.mjs
var __iconData = {
	name: "zap",
	size: 24,
	node: [["path", {
		d: "M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z",
		key: "1ozidm"
	}]]
};
__iconData.node;
var Zap = createLucideIcon(__iconData);
// src/ml/datasets.ts
var import_client = require_client();
var DATASET_PRESETS = [
	{
		id: "fold-logic",
		name: "Fold Logic Q&A",
		domain: "Reasoning",
		description: "Compact structured prompt-response pairs about architecture, gradients, and folding state.",
		samplePrompt: "Q: How does attention ",
		text: `Q: Hi
A: Hello! I am Fold Core 1M running locally and offline right inside your app.

Q: Who are you?
A: I am Fold Core 1M, a 1-million-parameter transformer trained from scratch in TypeScript.

Q: How does attention work?
A: Attention scores queries against keys, masks future tokens, applies softmax, and blends values.

Q: Why use layer norm?
A: Layer norm centers and scales each token vector so gradients stay stable across deeper blocks.

Q: What does AdamW update?
A: AdamW tracks first and second gradient moments, corrects bias, and applies decoupled weight decay.

Q: How does a model learn?
A: It runs a forward pass, measures cross-entropy loss, backpropagates gradients, and steps weights down.

Q: What is causal masking?
A: Causal masking blocks every token from attending to positions that come later in the sequence.

Q: Why clip gradient norm?
A: Gradient clipping caps steep updates so a single noisy batch cannot destabilize training loss.

Q: What sets model capacity?
A: Embedding width, layer count, attention heads, and feed-forward expansion determine parameter count.

Q: How does temperature sample?
A: Lower temperature sharpens probabilities toward top tokens; higher temperature increases variety.

Q: Why keep a validation split?
A: Validation loss tests whether the network generalizes beyond examples it already memorized.

Q: What does residual flow do?
A: Residual links add each block output back to its input so gradient signals bypass deep bottlenecks.

Q: How does token encoding work?
A: The tokenizer maps each character to an integer index that looks up a learned embedding row.

Q: What happens after training?
A: Export weights and config to JSON, load them into the runner, and deploy beside existing code.

Q: How do I build an Android screen?
A: Use Kotlin with @Composable functions, Material 3 components, and a ViewModel holding StateFlow.

Q: What is Jetpack Compose?
A: Jetpack Compose is Android's declarative UI toolkit where screens react automatically to state updates.

Q: How does StateFlow work?
A: StateFlow holds the latest UI state in a ViewModel and emits updates safely to Compose screens.

Q: How do I store data offline on Android?
A: Use Room with a Repository layer for structured SQLite data, or DataStore for small preferences.

Q: Can you run offline?
A: Yes. Fold Core 1M weights are bundled locally inside the app and need no internet connection.
`.trim()
	},
	{
		id: "ts-micro",
		name: "TypeScript Patterns",
		domain: "Code",
		description: "Small idiomatic TypeScript helper functions for testing syntactic learning.",
		samplePrompt: "export function ",
		text: `export function clamp(x: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, x));
}

export function mean(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function dot(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    sum += a[i] * b[i];
  }
  return sum;
}

export function norm(xs: number[]): number {
  return Math.sqrt(dot(xs, xs));
}

export function relu(x: number): number {
  return x > 0 ? x : 0;
}

export function sigmoid(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function scale(xs: number[], k: number): number[] {
  return xs.map((x) => x * k);
}

export function add(a: number[], b: number[]): number[] {
  return a.map((x, i) => x + b[i]);
}
`.trim()
	},
	{
		id: "verse",
		name: "Metered Verse",
		domain: "Language",
		description: "Rhythmic short stanzas with clear repetition for fast loss convergence.",
		samplePrompt: "Bright signals ",
		text: `Bright signals fold into the quiet line,
Each weight remembers what the pages teach.
A steady curve descends by small design,
And brings the hidden pattern into reach.

The morning matrix opens row by row,
Through masked attention waiting to align.
Soft probabilities begin to flow,
And turn the rawest token into sign.

No borrowed engine hides behind the frame,
No black-box answer answers in our stead.
Just clear arithmetic and honest aim,
From random noise to meaning clearly read.

Bright signals fold into the quiet line,
Each step refines the structure we have built.
A small transformer tuned by clean design,
With every layer balanced as it tilts.
`.trim()
	},
	{
		id: "kotlin-compose",
		name: "Android Compose",
		domain: "Mobile",
		description: "Idiomatic Kotlin and Jetpack Compose UI/ViewModel patterns for mobile training experiments.",
		samplePrompt: "@Composable\nfun ",
		text: `@Composable
fun CounterCard(count: Int, onIncrement: () -> Unit) {
    Card(modifier = Modifier.fillMaxWidth().padding(16.dp)) {
        Column(modifier = Modifier.padding(16.dp)) {
            Text(text = "Count: $count", style = MaterialTheme.typography.titleMedium)
            Spacer(modifier = Modifier.height(12.dp))
            Button(onClick = onIncrement) {
                Text("Add One")
            }
        }
    }
}

data class HomeUiState(
    val items: List<String> = emptyList(),
    val isLoading: Boolean = false,
    val error: String? = null
)

class HomeViewModel : ViewModel() {
    private val _state = MutableStateFlow(HomeUiState())
    val state: StateFlow<HomeUiState> = _state.asStateFlow()

    fun addItem(title: String) {
        if (title.isBlank()) return
        _state.update { it.copy(items = it.items + title.trim()) }
    }
}

@Composable
fun EmptyNotice(message: String) {
    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Text(text = message, style = MaterialTheme.typography.bodyMedium)
    }
}
`.trim()
	}
];
function splitTrainVal(tokenIds, trainFraction = .85) {
	if (tokenIds.length < 16) return {
		trainIds: [...tokenIds],
		valIds: [...tokenIds]
	};
	const splitIdx = Math.max(8, Math.floor(tokenIds.length * trainFraction));
	return {
		trainIds: tokenIds.slice(0, splitIdx),
		valIds: tokenIds.slice(splitIdx)
	};
}
// src/ml/tokenizer.ts
var DISPLAY_SPECIAL_MAP = {
	"\n": "↵",
	"	": "⇥",
	" ": "·"
};
function formatTokenDisplay(ch) {
	return DISPLAY_SPECIAL_MAP[ch] ?? ch;
}
var CharTokenizer = class CharTokenizer {
	constructor(chars) {
		const unique = Array.from(new Set(chars));
		if (unique.length === 0) unique.push(" ");
		this.chars = unique;
		this.vocabSize = unique.length;
		this.charToId = /* @__PURE__ */ new Map();
		unique.forEach((ch, idx) => this.charToId.set(ch, idx));
		this.unkId = this.charToId.get(" ") ?? 0;
	}
	static fromCorpus(corpus) {
		const set = /* @__PURE__ */ new Set();
		for (const ch of corpus) set.add(ch);
		const sorted = Array.from(set).sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0));
		return new CharTokenizer(sorted);
	}
	static fromSerialized(chars) {
		return new CharTokenizer(chars);
	}
	encode(text) {
		const ids = [];
		for (const ch of text) {
			const id = this.charToId.get(ch);
			ids.push(id !== void 0 ? id : this.unkId);
		}
		return ids;
	}
	decode(ids) {
		let out = "";
		for (const id of ids) out += this.chars[id] ?? "";
		return out;
	}
	snapshot(corpus) {
		const counts = /* @__PURE__ */ new Map();
		let total = 0;
		for (const ch of corpus) {
			counts.set(ch, (counts.get(ch) ?? 0) + 1);
			total += 1;
		}
		const frequencies = this.chars.map((char, id) => {
			const count = counts.get(char) ?? 0;
			return {
				char,
				id,
				count,
				share: total > 0 ? count / total : 0
			};
		}).sort((a, b) => b.count - a.count || a.id - b.id);
		return {
			chars: [...this.chars],
			unkId: this.unkId,
			totalChars: total,
			frequencies
		};
	}
	toJSON() {
		return { chars: [...this.chars] };
	}
};
// src/ml/transformer.ts
var LN_EPS = 1e-5;
var GELU_C = Math.sqrt(2 / Math.PI);
var GELU_K = .044715;
function createSeededRng(seed) {
	let s = seed >>> 0;
	return () => {
		s += 0x6d2b79f5;
		let t = s;
		t = Math.imul(t ^ t >>> 15, t | 1);
		t ^= t + Math.imul(t ^ t >>> 7, t | 61);
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
function gaussian(rng) {
	let u = 0;
	let v = 0;
	while (u === 0) u = rng();
	while (v === 0) v = rng();
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
function initNormal(len, std, rng) {
	const arr = new Float64Array(len);
	for (let i = 0; i < len; i += 1) arr[i] = gaussian(rng) * std;
	return arr;
}
function initFill(len, val) {
	const arr = new Float64Array(len);
	if (val !== 0) arr.fill(val);
	return arr;
}
function slugifyModelName(name) {
	return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "fold-nano";
}
function calculateParameterBreakdown(config) {
	const V = config.vocabSize;
	const B = config.blockSize;
	const D = config.nEmbd;
	const L = config.nLayers;
	const M = D * config.ffnMult;
	const tokCount = V * D;
	const posCount = B * D;
	const attnPerLayer = 4 * (D * D + D);
	const ffnPerLayer = D * M + M + M * D + D;
	const lnPerLayer = 4 * D;
	const finalLn = 2 * D;
	const headCount = D * V + V;
	const total = tokCount + posCount + L * (attnPerLayer + ffnPerLayer + lnPerLayer) + finalLn + headCount;
	const pct = (n) => total > 0 ? n / total * 100 : 0;
	return {
		total,
		items: [
			{
				group: "Token Embedding",
				shape: `[${V}, ${D}]`,
				count: tokCount,
				percent: pct(tokCount)
			},
			{
				group: "Position Embedding",
				shape: `[${B}, ${D}]`,
				count: posCount,
				percent: pct(posCount)
			},
			{
				group: `Self-Attention (×${L})`,
				shape: `4 × [${D}, ${D}] + b`,
				count: L * attnPerLayer,
				percent: pct(L * attnPerLayer)
			},
			{
				group: `Feed-Forward MLP (×${L})`,
				shape: `[${D}, ${M}] → [${M}, ${D}]`,
				count: L * ffnPerLayer,
				percent: pct(L * ffnPerLayer)
			},
			{
				group: `LayerNorms (×${L * 2 + 1})`,
				shape: `γ, β ∈ ℝ^${D}`,
				count: L * lnPerLayer + finalLn,
				percent: pct(L * lnPerLayer + finalLn)
			},
			{
				group: "Language Model Head",
				shape: `[${D}, ${V}] + b`,
				count: headCount,
				percent: pct(headCount)
			}
		]
	};
}
function computeLearningRate(step, cfg) {
	const peak = cfg.learningRate;
	const minLr = peak * .1;
	if (cfg.lrSchedule === "constant") {
		if (cfg.warmupSteps > 0 && step < cfg.warmupSteps) return peak * ((step + 1) / cfg.warmupSteps);
		return peak;
	}
	if (cfg.warmupSteps > 0 && step < cfg.warmupSteps) return peak * ((step + 1) / cfg.warmupSteps);
	const decaySteps = Math.max(1, cfg.maxSteps - cfg.warmupSteps);
	const progress = Math.min(1, Math.max(0, (step - cfg.warmupSteps) / decaySteps));
	return minLr + .5 * (1 + Math.cos(Math.PI * progress)) * (peak - minLr);
}
function layerNormForward(x, g, b, T, D) {
	const xHat = new Float64Array(T * D);
	const invStd = new Float64Array(T);
	const out = new Float64Array(T * D);
	for (let t = 0; t < T; t += 1) {
		const off = t * D;
		let sum = 0;
		for (let i = 0; i < D; i += 1) sum += x[off + i];
		const mean = sum / D;
		let vSum = 0;
		for (let i = 0; i < D; i += 1) {
			const diff = x[off + i] - mean;
			vSum += diff * diff;
		}
		const inv = 1 / Math.sqrt(vSum / D + LN_EPS);
		invStd[t] = inv;
		for (let i = 0; i < D; i += 1) {
			const h = (x[off + i] - mean) * inv;
			xHat[off + i] = h;
			out[off + i] = g[i] * h + b[i];
		}
	}
	return {
		xHat,
		invStd,
		out
	};
}
function layerNormBackward(dy, cache, g, dx, dg, db, T, D) {
	const { xHat, invStd } = cache;
	for (let t = 0; t < T; t += 1) {
		const off = t * D;
		const inv = invStd[t];
		let sumDxhat = 0;
		let sumDxhatXhat = 0;
		for (let i = 0; i < D; i += 1) {
			const dyVal = dy[off + i];
			const xh = xHat[off + i];
			dg[i] += dyVal * xh;
			db[i] += dyVal;
			const dxhat = dyVal * g[i];
			sumDxhat += dxhat;
			sumDxhatXhat += dxhat * xh;
		}
		const scale = inv / D;
		for (let i = 0; i < D; i += 1) {
			const dxhat = dy[off + i] * g[i];
			dx[off + i] += scale * (D * dxhat - sumDxhat - xHat[off + i] * sumDxhatXhat);
		}
	}
}
function linearForward(x, w, b, T, inDim, outDim) {
	const out = new Float64Array(T * outDim);
	for (let t = 0; t < T; t += 1) {
		const xOff = t * inDim;
		const oOff = t * outDim;
		for (let o = 0; o < outDim; o += 1) out[oOff + o] = b[o];
		for (let i = 0; i < inDim; i += 1) {
			const xi = x[xOff + i];
			const wOff = i * outDim;
			for (let o = 0; o < outDim; o += 1) out[oOff + o] += xi * w[wOff + o];
		}
	}
	return out;
}
function linearBackward(dy, x, w, dx, dw, db, T, inDim, outDim) {
	for (let t = 0; t < T; t += 1) {
		const xOff = t * inDim;
		const yOff = t * outDim;
		for (let o = 0; o < outDim; o += 1) db[o] += dy[yOff + o];
		for (let i = 0; i < inDim; i += 1) {
			const xi = x[xOff + i];
			const wOff = i * outDim;
			let acc = 0;
			for (let o = 0; o < outDim; o += 1) {
				const dyo = dy[yOff + o];
				dw[wOff + o] += xi * dyo;
				acc += dyo * w[wOff + o];
			}
			dx[xOff + i] += acc;
		}
	}
}
function activateForward(x, type) {
	const out = new Float64Array(x.length);
	for (let i = 0; i < x.length; i += 1) {
		const v = x[i];
		if (type === "relu") out[i] = v > 0 ? v : 0;
		else if (type === "tanh") out[i] = Math.tanh(v);
		else {
			const u = GELU_C * (v + GELU_K * v * v * v);
			out[i] = .5 * v * (1 + Math.tanh(u));
		}
	}
	return out;
}
function activateBackward(dy, pre, type) {
	const dx = new Float64Array(pre.length);
	for (let i = 0; i < pre.length; i += 1) {
		const v = pre[i];
		if (type === "relu") dx[i] = v > 0 ? dy[i] : 0;
		else if (type === "tanh") {
			const th = Math.tanh(v);
			dx[i] = dy[i] * (1 - th * th);
		} else {
			const u = GELU_C * (v + GELU_K * v * v * v);
			const th = Math.tanh(u);
			const du = GELU_C * (1 + 3 * GELU_K * v * v);
			const grad = .5 * (1 + th) + .5 * v * (1 - th * th) * du;
			dx[i] = dy[i] * grad;
		}
	}
	return dx;
}
function softmaxArray(logits, offset, length) {
	let maxVal = -1e400;
	for (let i = 0; i < length; i += 1) {
		const v = logits[offset + i];
		if (v > maxVal) maxVal = v;
	}
	const out = new Float64Array(length);
	let sum = 0;
	for (let i = 0; i < length; i += 1) {
		const e = Math.exp(logits[offset + i] - maxVal);
		out[i] = e;
		sum += e;
	}
	const inv = sum > 0 ? 1 / sum : 0;
	for (let i = 0; i < length; i += 1) out[i] *= inv;
	return out;
}
var FoldTransformer = class FoldTransformer {
	constructor(config) {
		this.step = 0;
		this.tokensSeen = 0;
		this.lastTrainLoss = null;
		this.lastValLoss = null;
		if (config.nEmbd % config.nHead !== 0) throw new Error(`nEmbd (${config.nEmbd}) must be divisible by nHead (${config.nHead})`);
		this.config = { ...config };
		const rng = createSeededRng(config.seed);
		const V = config.vocabSize;
		const B = config.blockSize;
		const D = config.nEmbd;
		const M = D * config.ffnMult;
		const embStd = .04;
		const resScale = 1 / Math.sqrt(2 * Math.max(1, config.nLayers));
		this.tokEmb = initNormal(V * D, embStd, rng);
		this.posEmb = initNormal(B * D, embStd, rng);
		this.layers = [];
		for (let l = 0; l < config.nLayers; l += 1) {
			const attnStd = 1 / Math.sqrt(D);
			const ffnInStd = 1 / Math.sqrt(D);
			const ffnOutStd = 1 / Math.sqrt(M) * resScale;
			this.layers.push({
				ln1G: initFill(D, 1),
				ln1B: initFill(D, 0),
				wq: initNormal(D * D, attnStd * .5, rng),
				bq: initFill(D, 0),
				wk: initNormal(D * D, attnStd * .5, rng),
				bk: initFill(D, 0),
				wv: initNormal(D * D, attnStd * .5, rng),
				bv: initFill(D, 0),
				wo: initNormal(D * D, attnStd * resScale * .5, rng),
				bo: initFill(D, 0),
				ln2G: initFill(D, 1),
				ln2B: initFill(D, 0),
				w1: initNormal(D * M, ffnInStd * .5, rng),
				b1: initFill(M, 0),
				w2: initNormal(M * D, ffnOutStd * .5, rng),
				b2: initFill(D, 0)
			});
		}
		this.lnfG = initFill(D, 1);
		this.lnfB = initFill(D, 0);
		this.lmHead = initNormal(D * V, 1 / Math.sqrt(D) * .5, rng);
		this.lmBias = initFill(V, 0);
		this.paramEntries = [{
			key: "tokEmb",
			array: this.tokEmb,
			decay: true
		}, {
			key: "posEmb",
			array: this.posEmb,
			decay: true
		}];
		this.layers.forEach((layer, idx) => {
			this.paramEntries.push({
				key: `l${idx}.ln1G`,
				array: layer.ln1G,
				decay: false
			}, {
				key: `l${idx}.ln1B`,
				array: layer.ln1B,
				decay: false
			}, {
				key: `l${idx}.wq`,
				array: layer.wq,
				decay: true
			}, {
				key: `l${idx}.bq`,
				array: layer.bq,
				decay: false
			}, {
				key: `l${idx}.wk`,
				array: layer.wk,
				decay: true
			}, {
				key: `l${idx}.bk`,
				array: layer.bk,
				decay: false
			}, {
				key: `l${idx}.wv`,
				array: layer.wv,
				decay: true
			}, {
				key: `l${idx}.bv`,
				array: layer.bv,
				decay: false
			}, {
				key: `l${idx}.wo`,
				array: layer.wo,
				decay: true
			}, {
				key: `l${idx}.bo`,
				array: layer.bo,
				decay: false
			}, {
				key: `l${idx}.ln2G`,
				array: layer.ln2G,
				decay: false
			}, {
				key: `l${idx}.ln2B`,
				array: layer.ln2B,
				decay: false
			}, {
				key: `l${idx}.w1`,
				array: layer.w1,
				decay: true
			}, {
				key: `l${idx}.b1`,
				array: layer.b1,
				decay: false
			}, {
				key: `l${idx}.w2`,
				array: layer.w2,
				decay: true
			}, {
				key: `l${idx}.b2`,
				array: layer.b2,
				decay: false
			});
		});
		this.paramEntries.push({
			key: "lnfG",
			array: this.lnfG,
			decay: false
		}, {
			key: "lnfB",
			array: this.lnfB,
			decay: false
		}, {
			key: "lmHead",
			array: this.lmHead,
			decay: true
		}, {
			key: "lmBias",
			array: this.lmBias,
			decay: false
		});
		this.gradMap = /* @__PURE__ */ new Map();
		this.mMap = /* @__PURE__ */ new Map();
		this.vMap = /* @__PURE__ */ new Map();
		for (const entry of this.paramEntries) {
			this.gradMap.set(entry.key, new Float64Array(entry.array.length));
			this.mMap.set(entry.key, new Float64Array(entry.array.length));
			this.vMap.set(entry.key, new Float64Array(entry.array.length));
		}
	}
	get parameterCount() {
		let total = 0;
		for (const entry of this.paramEntries) total += entry.array.length;
		return total;
	}
	getNamedParams() {
		return this.paramEntries.map((e) => ({
			key: e.key,
			array: e.array
		}));
	}
	getGrad(key) {
		const g = this.gradMap.get(key);
		if (!g) throw new Error(`Unknown parameter key: ${key}`);
		return g;
	}
	zeroGrads() {
		for (const grad of this.gradMap.values()) grad.fill(0);
	}
	forwardWithCache(inputIds) {
		const { nEmbd: D, nHead: H, ffnMult, vocabSize: V, blockSize, activation } = this.config;
		const M = D * ffnMult;
		const T = inputIds.length;
		if (T === 0 || T > blockSize) throw new Error(`Input length ${T} out of bounds [1, ${blockSize}]`);
		const Dh = D / H;
		const scale = 1 / Math.sqrt(Dh);
		let x = new Float64Array(T * D);
		for (let t = 0; t < T; t += 1) {
			const tokOff = inputIds[t] * D;
			const posOff = t * D;
			for (let d = 0; d < D; d += 1) x[posOff + d] = this.tokEmb[tokOff + d] + this.posEmb[posOff + d];
		}
		const layerCaches = [];
		for (let l = 0; l < this.layers.length; l += 1) {
			const lp = this.layers[l];
			const xIn = x;
			const ln1 = layerNormForward(xIn, lp.ln1G, lp.ln1B, T, D);
			const q = linearForward(ln1.out, lp.wq, lp.bq, T, D, D);
			const k = linearForward(ln1.out, lp.wk, lp.bk, T, D, D);
			const v = linearForward(ln1.out, lp.wv, lp.bv, T, D, D);
			const probs = new Float64Array(H * T * T);
			const ctx = new Float64Array(T * D);
			for (let h = 0; h < H; h += 1) {
				const hdOff = h * Dh;
				const pHeadOff = h * T * T;
				for (let i = 0; i < T; i += 1) {
					const qOff = i * D + hdOff;
					const pRowOff = pHeadOff + i * T;
					let maxScore = -1e400;
					for (let j = 0; j <= i; j += 1) {
						const kOff = j * D + hdOff;
						let s = 0;
						for (let d = 0; d < Dh; d += 1) s += q[qOff + d] * k[kOff + d];
						s *= scale;
						probs[pRowOff + j] = s;
						if (s > maxScore) maxScore = s;
					}
					let sumExp = 0;
					for (let j = 0; j <= i; j += 1) {
						const e = Math.exp(probs[pRowOff + j] - maxScore);
						probs[pRowOff + j] = e;
						sumExp += e;
					}
					const invSum = 1 / sumExp;
					for (let j = 0; j <= i; j += 1) probs[pRowOff + j] *= invSum;
					const cOff = i * D + hdOff;
					for (let j = 0; j <= i; j += 1) {
						const p = probs[pRowOff + j];
						const vOff = j * D + hdOff;
						for (let d = 0; d < Dh; d += 1) ctx[cOff + d] += p * v[vOff + d];
					}
				}
			}
			const attnOut = linearForward(ctx, lp.wo, lp.bo, T, D, D);
			const res1 = new Float64Array(T * D);
			for (let i = 0; i < T * D; i += 1) res1[i] = xIn[i] + attnOut[i];
			const ln2 = layerNormForward(res1, lp.ln2G, lp.ln2B, T, D);
			const ffnPre = linearForward(ln2.out, lp.w1, lp.b1, T, D, M);
			const ffnAct = activateForward(ffnPre, activation);
			const ffnOut = linearForward(ffnAct, lp.w2, lp.b2, T, M, D);
			const xNext = new Float64Array(T * D);
			for (let i = 0; i < T * D; i += 1) xNext[i] = res1[i] + ffnOut[i];
			layerCaches.push({
				xIn,
				ln1,
				q,
				k,
				v,
				probs,
				ctx,
				attnOut,
				res1,
				ln2,
				ffnPre,
				ffnAct,
				ffnOut
			});
			x = xNext;
		}
		const lnfCache = layerNormForward(x, this.lnfG, this.lnfB, T, D);
		return {
			T,
			logits: linearForward(lnfCache.out, this.lmHead, this.lmBias, T, D, V),
			layerCaches,
			lnfCache
		};
	}
	forward(inputIds) {
		return this.forwardWithCache(inputIds).logits;
	}
	computeLossAndBackward(inputIds, targetIds, lossScale = 1) {
		const { nEmbd: D, nHead: H, ffnMult, vocabSize: V, activation } = this.config;
		const M = D * ffnMult;
		const Dh = D / H;
		const scale = 1 / Math.sqrt(Dh);
		const { T, logits, layerCaches, lnfCache } = this.forwardWithCache(inputIds);
		let totalLoss = 0;
		const dLogits = new Float64Array(T * V);
		const coeff = lossScale / T;
		for (let t = 0; t < T; t += 1) {
			const off = t * V;
			const target = targetIds[t];
			const probs = softmaxArray(logits, off, V);
			const pTarget = Math.max(probs[target], 1e-12);
			totalLoss -= Math.log(pTarget);
			for (let v = 0; v < V; v += 1) dLogits[off + v] = (probs[v] - (v === target ? 1 : 0)) * coeff;
		}
		const dLnfOut = new Float64Array(T * D);
		linearBackward(dLogits, lnfCache.out, this.lmHead, dLnfOut, this.getGrad("lmHead"), this.getGrad("lmBias"), T, D, V);
		let dX = new Float64Array(T * D);
		layerNormBackward(dLnfOut, lnfCache, this.lnfG, dX, this.getGrad("lnfG"), this.getGrad("lnfB"), T, D);
		for (let l = this.layers.length - 1; l >= 0; l -= 1) {
			const lp = this.layers[l];
			const lc = layerCaches[l];
			const dFfnAct = new Float64Array(T * M);
			linearBackward(dX, lc.ffnAct, lp.w2, dFfnAct, this.getGrad(`l${l}.w2`), this.getGrad(`l${l}.b2`), T, M, D);
			const dFfnPre = activateBackward(dFfnAct, lc.ffnPre, activation);
			const dLn2Out = new Float64Array(T * D);
			linearBackward(dFfnPre, lc.ln2.out, lp.w1, dLn2Out, this.getGrad(`l${l}.w1`), this.getGrad(`l${l}.b1`), T, D, M);
			const dRes1 = new Float64Array(dX);
			layerNormBackward(dLn2Out, lc.ln2, lp.ln2G, dRes1, this.getGrad(`l${l}.ln2G`), this.getGrad(`l${l}.ln2B`), T, D);
			const dCtx = new Float64Array(T * D);
			linearBackward(dRes1, lc.ctx, lp.wo, dCtx, this.getGrad(`l${l}.wo`), this.getGrad(`l${l}.bo`), T, D, D);
			const dQ = new Float64Array(T * D);
			const dK = new Float64Array(T * D);
			const dV = new Float64Array(T * D);
			for (let h = 0; h < H; h += 1) {
				const hdOff = h * Dh;
				const pHeadOff = h * T * T;
				for (let i = 0; i < T; i += 1) {
					const cOff = i * D + hdOff;
					const pRowOff = pHeadOff + i * T;
					const dProbs = new Float64Array(i + 1);
					let dotPdP = 0;
					for (let j = 0; j <= i; j += 1) {
						const vOff = j * D + hdOff;
						const p = lc.probs[pRowOff + j];
						let dp = 0;
						for (let d = 0; d < Dh; d += 1) {
							dp += dCtx[cOff + d] * lc.v[vOff + d];
							dV[vOff + d] += p * dCtx[cOff + d];
						}
						dProbs[j] = dp;
						dotPdP += p * dp;
					}
					const qOff = i * D + hdOff;
					for (let j = 0; j <= i; j += 1) {
						const dScore = lc.probs[pRowOff + j] * (dProbs[j] - dotPdP) * scale;
						const kOff = j * D + hdOff;
						for (let d = 0; d < Dh; d += 1) {
							dQ[qOff + d] += dScore * lc.k[kOff + d];
							dK[kOff + d] += dScore * lc.q[qOff + d];
						}
					}
				}
			}
			const dLn1Out = new Float64Array(T * D);
			linearBackward(dQ, lc.ln1.out, lp.wq, dLn1Out, this.getGrad(`l${l}.wq`), this.getGrad(`l${l}.bq`), T, D, D);
			linearBackward(dK, lc.ln1.out, lp.wk, dLn1Out, this.getGrad(`l${l}.wk`), this.getGrad(`l${l}.bk`), T, D, D);
			linearBackward(dV, lc.ln1.out, lp.wv, dLn1Out, this.getGrad(`l${l}.wv`), this.getGrad(`l${l}.bv`), T, D, D);
			const dXIn = new Float64Array(dRes1);
			layerNormBackward(dLn1Out, lc.ln1, lp.ln1G, dXIn, this.getGrad(`l${l}.ln1G`), this.getGrad(`l${l}.ln1B`), T, D);
			dX = dXIn;
		}
		const dTok = this.getGrad("tokEmb");
		const dPos = this.getGrad("posEmb");
		for (let t = 0; t < T; t += 1) {
			const tokOff = inputIds[t] * D;
			const posOff = t * D;
			for (let d = 0; d < D; d += 1) {
				const g = dX[posOff + d];
				dTok[tokOff + d] += g;
				dPos[posOff + d] += g;
			}
		}
		return totalLoss / T;
	}
	evaluateLoss(tokenIds, maxSamples = 6, rngSeed = 1337) {
		const B = this.config.blockSize;
		if (tokenIds.length <= 2) return 0;
		const T = Math.min(B, tokenIds.length - 1);
		const maxStart = Math.max(0, tokenIds.length - T - 1);
		const rng = createSeededRng(rngSeed);
		const n = maxStart === 0 ? 1 : maxSamples;
		let sum = 0;
		for (let s = 0; s < n; s += 1) {
			const start = maxStart === 0 ? 0 : Math.floor(rng() * (maxStart + 1));
			const inp = tokenIds.slice(start, start + T);
			const tgt = tokenIds.slice(start + 1, start + T + 1);
			const { logits } = this.forwardWithCache(inp);
			const V = this.config.vocabSize;
			let seqLoss = 0;
			for (let t = 0; t < T; t += 1) {
				const probs = softmaxArray(logits, t * V, V);
				seqLoss -= Math.log(Math.max(probs[tgt[t]], 1e-12));
			}
			sum += seqLoss / T;
		}
		return sum / n;
	}
	trainStep(trainIds, cfg, rng) {
		const B = this.config.blockSize;
		const T = Math.min(B, Math.max(1, trainIds.length - 1));
		const maxStart = Math.max(0, trainIds.length - T - 1);
		const batchSize = Math.max(1, cfg.batchSize);
		this.zeroGrads();
		let batchLoss = 0;
		const invBatch = 1 / batchSize;
		for (let b = 0; b < batchSize; b += 1) {
			const start = maxStart === 0 ? 0 : Math.floor(rng() * (maxStart + 1));
			const inp = trainIds.slice(start, start + T);
			const tgt = trainIds.slice(start + 1, start + T + 1);
			batchLoss += this.computeLossAndBackward(inp, tgt, invBatch) * invBatch;
		}
		let normSq = 0;
		for (const entry of this.paramEntries) {
			const g = this.getGrad(entry.key);
			for (let i = 0; i < g.length; i += 1) normSq += g[i] * g[i];
		}
		const gradNorm = Math.sqrt(normSq);
		if (cfg.gradClip > 0 && gradNorm > cfg.gradClip) {
			const clipScale = cfg.gradClip / (gradNorm + 1e-12);
			for (const entry of this.paramEntries) {
				const g = this.getGrad(entry.key);
				for (let i = 0; i < g.length; i += 1) g[i] *= clipScale;
			}
		}
		const lr = computeLearningRate(this.step, cfg);
		this.step += 1;
		const tokens = batchSize * T;
		this.tokensSeen += tokens;
		this.lastTrainLoss = batchLoss;
		if (cfg.optimizer === "adamw") {
			const beta1 = .9;
			const beta2 = .999;
			const eps = 1e-8;
			const bc1 = 1 - Math.pow(beta1, this.step);
			const bc2 = 1 - Math.pow(beta2, this.step);
			for (const entry of this.paramEntries) {
				const p = entry.array;
				const g = this.getGrad(entry.key);
				const m = this.mMap.get(entry.key);
				const v = this.vMap.get(entry.key);
				const wd = entry.decay ? cfg.weightDecay : 0;
				for (let i = 0; i < p.length; i += 1) {
					const gi = g[i];
					const mi = beta1 * m[i] + .09999999999999998 * gi;
					const vi = beta2 * v[i] + .0010000000000000009 * gi * gi;
					m[i] = mi;
					v[i] = vi;
					const mHat = mi / bc1;
					const vHat = vi / bc2;
					if (wd > 0) p[i] -= lr * wd * p[i];
					p[i] -= lr * mHat / (Math.sqrt(vHat) + eps);
				}
			}
		} else {
			const momentum = .9;
			for (const entry of this.paramEntries) {
				const p = entry.array;
				const g = this.getGrad(entry.key);
				const m = this.mMap.get(entry.key);
				const wd = entry.decay ? cfg.weightDecay : 0;
				for (let i = 0; i < p.length; i += 1) {
					const gi = g[i] + (wd > 0 ? wd * p[i] : 0);
					const vi = momentum * m[i] + gi;
					m[i] = vi;
					p[i] -= lr * vi;
				}
			}
		}
		return {
			loss: batchLoss,
			gradNorm,
			lr,
			tokens
		};
	}
	inspectAttention(text, tokenizer) {
		const rawIds = tokenizer.encode(text);
		const ids = rawIds.length > 0 ? rawIds.slice(-this.config.blockSize) : [0];
		const { T, layerCaches } = this.forwardWithCache(ids);
		const H = this.config.nHead;
		const layers = layerCaches.map((lc) => {
			const heads = [];
			for (let h = 0; h < H; h += 1) {
				const matrix = [];
				const hOff = h * T * T;
				for (let i = 0; i < T; i += 1) {
					const row = [];
					for (let j = 0; j < T; j += 1) row.push(j <= i ? lc.probs[hOff + i * T + j] : 0);
					matrix.push(row);
				}
				heads.push(matrix);
			}
			return heads;
		});
		return {
			tokens: ids.map((id) => tokenizer.chars[id] ?? ""),
			tokenIds: ids,
			layers
		};
	}
	generate(prompt, tokenizer, options = {}) {
		const maxNewTokens = options.maxNewTokens ?? 64;
		const temperature = Math.max(.05, options.temperature ?? .75);
		const topK = Math.max(1, Math.min(tokenizer.vocabSize, options.topK ?? 8));
		const rng = createSeededRng(options.seed ?? Date.now());
		const ids = prompt.length > 0 ? tokenizer.encode(prompt) : [0];
		const generatedIds = [];
		const steps = [];
		const V = this.config.vocabSize;
		for (let s = 0; s < maxNewTokens; s += 1) {
			const context = ids.slice(-this.config.blockSize);
			const logits = this.forward(context);
			const lastOff = (context.length - 1) * V;
			const scaled = new Float64Array(V);
			for (let v = 0; v < V; v += 1) scaled[v] = logits[lastOff + v] / temperature;
			const rawProbs = softmaxArray(scaled, 0, V);
			const ranked = [];
			for (let v = 0; v < V; v += 1) ranked.push({
				tokenId: v,
				token: tokenizer.chars[v] ?? "",
				logit: logits[lastOff + v],
				probability: rawProbs[v]
			});
			ranked.sort((a, b) => b.probability - a.probability);
			const candidates = ranked.slice(0, topK);
			const sumTop = candidates.reduce((acc, c) => acc + c.probability, 0);
			const normalized = candidates.map((c) => ({
				...c,
				probability: sumTop > 0 ? c.probability / sumTop : 1 / candidates.length
			}));
			let r = rng();
			let chosen = normalized[0];
			for (const c of normalized) {
				r -= c.probability;
				if (r <= 0) {
					chosen = c;
					break;
				}
			}
			ids.push(chosen.tokenId);
			generatedIds.push(chosen.tokenId);
			steps.push({
				tokenId: chosen.tokenId,
				token: chosen.token,
				probability: chosen.probability,
				candidates: normalized.slice(0, Math.min(6, normalized.length))
			});
		}
		const completion = tokenizer.decode(generatedIds);
		return {
			prompt,
			completion,
			fullText: prompt + completion,
			steps
		};
	}
	exportWeightStats() {
		let min = 1e400;
		let max = -1e400;
		let sum = 0;
		let sumAbs = 0;
		let sumSq = 0;
		let count = 0;
		const matrices = this.paramEntries.filter((entry) => !entry.key.endsWith("ln1G") && !entry.key.endsWith("ln2G") && entry.key !== "lnfG");
		const source = matrices.length > 0 ? matrices : this.paramEntries;
		for (const entry of source) {
			const a = entry.array;
			for (let i = 0; i < a.length; i += 1) {
				const v = a[i];
				if (v < min) min = v;
				if (v > max) max = v;
				sum += v;
				sumAbs += Math.abs(v);
				sumSq += v * v;
				count += 1;
			}
		}
		const mean = count > 0 ? sum / count : 0;
		const variance = count > 0 ? Math.max(0, sumSq / count - mean * mean) : 0;
		const bins = 24;
		const histogram = new Array(bins).fill(0);
		const range = max - min || 1;
		for (const entry of source) {
			const a = entry.array;
			for (let i = 0; i < a.length; i += 1) {
				const idx = Math.min(23, Math.max(0, Math.floor((a[i] - min) / range * bins)));
				histogram[idx] += 1;
			}
		}
		return {
			min: Number.isFinite(min) ? min : 0,
			max: Number.isFinite(max) ? max : 0,
			meanAbs: count > 0 ? sumAbs / count : 0,
			std: Math.sqrt(variance),
			histogram
		};
	}
	exportCheckpoint(trainingConfig, tokenizer) {
		const weights = {};
		for (const entry of this.paramEntries) weights[entry.key] = Array.from(entry.array, (v) => Number(v.toFixed(6)));
		return {
			format: "fold-ai-checkpoint-v1",
			createdAt: (/* @__PURE__ */ new Date()).toISOString(),
			modelConfig: { ...this.config },
			trainingConfig: { ...trainingConfig },
			tokenizer: tokenizer.toJSON(),
			step: this.step,
			tokensSeen: this.tokensSeen,
			lastTrainLoss: this.lastTrainLoss,
			lastValLoss: this.lastValLoss,
			weights
		};
	}
	exportWeightsBinary() {
		const out = new Float32Array(this.parameterCount);
		let offset = 0;
		for (const entry of this.paramEntries) {
			const a = entry.array;
			for (let i = 0; i < a.length; i += 1) out[offset + i] = a[i];
			offset += a.length;
		}
		return out;
	}
	loadWeightsBinary(values) {
		const expected = this.parameterCount;
		if (values.length !== expected) throw new Error(`Binary weight length mismatch: got ${values.length}, expected ${expected}`);
		let offset = 0;
		for (const entry of this.paramEntries) {
			const a = entry.array;
			for (let i = 0; i < a.length; i += 1) a[i] = values[offset + i];
			offset += a.length;
		}
	}
	static fromCheckpoint(data) {
		const model = new FoldTransformer(data.modelConfig);
		model.step = data.step;
		model.tokensSeen = data.tokensSeen;
		model.lastTrainLoss = data.lastTrainLoss;
		model.lastValLoss = data.lastValLoss;
		for (const entry of model.paramEntries) {
			const saved = data.weights[entry.key];
			if (!saved || saved.length !== entry.array.length) throw new Error(`Checkpoint weight mismatch for ${entry.key}`);
			for (let i = 0; i < entry.array.length; i += 1) entry.array[i] = saved[i];
		}
		return model;
	}
};
// src/ml/codegen.ts
function sanitizeFolderPath(folder) {
	return folder.trim().replace(/\\/g, "/").replace(/^\/+|\/+$/g, "").split("/").filter((part) => part && part !== "." && part !== "..").map((part) => part.replace(/[^a-zA-Z0-9._-]/g, "-")).join("/") || "models/fold-nano";
}
function generateModelBundle(folder, modelConfig, trainingConfig, tokenizer, checkpoint, binaryWeightsInfo) {
	const baseDir = sanitizeFolderPath(folder);
	const paramInfo = calculateParameterBreakdown(modelConfig);
	const finalLossStr = checkpoint.lastTrainLoss !== null ? checkpoint.lastTrainLoss.toFixed(4) : "untrained";
	const valLossStr = checkpoint.lastValLoss !== null ? checkpoint.lastValLoss.toFixed(4) : "n/a";
	const configJson = JSON.stringify({
		model: modelConfig,
		training: trainingConfig,
		parameters: paramInfo.total,
		step: checkpoint.step,
		tokensSeen: checkpoint.tokensSeen,
		lastTrainLoss: checkpoint.lastTrainLoss,
		lastValLoss: checkpoint.lastValLoss,
		...binaryWeightsInfo ? { binaryWeights: binaryWeightsInfo } : {}
	}, null, 2);
	const tokenizerTs = `// Generated by Fold AI Studio
// Zero-dependency character tokenizer matching weights.json

export const VOCAB_CHARS: string[] = ${JSON.stringify(tokenizer.chars)};

export class FoldTokenizer {
  public readonly chars = VOCAB_CHARS;
  public readonly vocabSize = VOCAB_CHARS.length;
  private readonly charToId = new Map<string, number>();
  private readonly unkId: number;

  constructor() {
    this.chars.forEach((ch, idx) => this.charToId.set(ch, idx));
    this.unkId = this.charToId.get(' ') ?? 0;
  }

  encode(text: string): number[] {
    return Array.from(text, (ch) => this.charToId.get(ch) ?? this.unkId);
  }

  decode(ids: number[]): string {
    return ids.map((id) => this.chars[id] ?? '').join('');
  }
}
`;
	const modelTs = `// Generated by Fold AI Studio
// Standalone zero-dependency inference runner for ${modelConfig.name}

import { FoldTokenizer } from './tokenizer';

export interface FoldWeights {
  modelConfig: {
    vocabSize: number;
    blockSize: number;
    nLayers: number;
    nHead: number;
    nEmbd: number;
    ffnMult: number;
    activation: 'gelu' | 'relu' | 'tanh';
  };
  weights: Record<string, number[]>;
}

const LN_EPS = 1e-5;
const GELU_C = Math.sqrt(2 / Math.PI);

function layerNorm(x: number[], g: number[], b: number[], T: number, D: number): number[] {
  const out = new Array<number>(T * D);
  for (let t = 0; t < T; t += 1) {
    const off = t * D;
    let mean = 0;
    for (let i = 0; i < D; i += 1) mean += x[off + i];
    mean /= D;
    let variance = 0;
    for (let i = 0; i < D; i += 1) {
      const diff = x[off + i] - mean;
      variance += diff * diff;
    }
    const inv = 1 / Math.sqrt(variance / D + LN_EPS);
    for (let i = 0; i < D; i += 1) {
      out[off + i] = g[i] * ((x[off + i] - mean) * inv) + b[i];
    }
  }
  return out;
}

function linear(x: number[], w: number[], b: number[], T: number, inD: number, outD: number): number[] {
  const out = new Array<number>(T * outD);
  for (let t = 0; t < T; t += 1) {
    for (let o = 0; o < outD; o += 1) {
      let acc = b[o];
      for (let i = 0; i < inD; i += 1) {
        acc += x[t * inD + i] * w[i * outD + o];
      }
      out[t * outD + o] = acc;
    }
  }
  return out;
}

function activate(x: number[], kind: 'gelu' | 'relu' | 'tanh'): number[] {
  return x.map((v) => {
    if (kind === 'relu') return v > 0 ? v : 0;
    if (kind === 'tanh') return Math.tanh(v);
    return 0.5 * v * (1 + Math.tanh(GELU_C * (v + 0.044715 * v * v * v)));
  });
}

function softmax(xs: number[]): number[] {
  const max = Math.max(...xs);
  const exps = xs.map((x) => Math.exp(x - max));
  const sum = exps.reduce((a, b) => a + b, 0);
  return exps.map((e) => e / sum);
}

export class FoldModel {
  private readonly cfg: FoldWeights['modelConfig'];
  private readonly w: Record<string, number[]>;
  public readonly tokenizer = new FoldTokenizer();

  constructor(checkpoint: FoldWeights) {
    this.cfg = checkpoint.modelConfig;
    this.w = checkpoint.weights;
  }

  forward(ids: number[]): number[] {
    const { nEmbd: D, nHead: H, ffnMult, nLayers, vocabSize: V, activation } = this.cfg;
    const T = ids.length;
    const Dh = D / H;
    const M = D * ffnMult;
    const scale = 1 / Math.sqrt(Dh);

    let x = new Array<number>(T * D);
    for (let t = 0; t < T; t += 1) {
      for (let d = 0; d < D; d += 1) {
        x[t * D + d] = this.w['tokEmb'][ids[t] * D + d] + this.w['posEmb'][t * D + d];
      }
    }

    for (let l = 0; l < nLayers; l += 1) {
      const p = \`l\${l}.\`;
      const ln1 = layerNorm(x, this.w[p + 'ln1G'], this.w[p + 'ln1B'], T, D);
      const q = linear(ln1, this.w[p + 'wq'], this.w[p + 'bq'], T, D, D);
      const k = linear(ln1, this.w[p + 'wk'], this.w[p + 'bk'], T, D, D);
      const v = linear(ln1, this.w[p + 'wv'], this.w[p + 'bv'], T, D, D);

      const ctx = new Array<number>(T * D).fill(0);
      for (let h = 0; h < H; h += 1) {
        for (let i = 0; i < T; i += 1) {
          const scores: number[] = [];
          for (let j = 0; j <= i; j += 1) {
            let s = 0;
            for (let d = 0; d < Dh; d += 1) {
              s += q[i * D + h * Dh + d] * k[j * D + h * Dh + d];
            }
            scores.push(s * scale);
          }
          const probs = softmax(scores);
          for (let j = 0; j <= i; j += 1) {
            for (let d = 0; d < Dh; d += 1) {
              ctx[i * D + h * Dh + d] += probs[j] * v[j * D + h * Dh + d];
            }
          }
        }
      }

      const attnOut = linear(ctx, this.w[p + 'wo'], this.w[p + 'bo'], T, D, D);
      const res1 = x.map((val, idx) => val + attnOut[idx]);
      const ln2 = layerNorm(res1, this.w[p + 'ln2G'], this.w[p + 'ln2B'], T, D);
      const h1 = activate(linear(ln2, this.w[p + 'w1'], this.w[p + 'b1'], T, D, M), activation);
      const ffnOut = linear(h1, this.w[p + 'w2'], this.w[p + 'b2'], T, M, D);
      x = res1.map((val, idx) => val + ffnOut[idx]);
    }

    const lnf = layerNorm(x, this.w['lnfG'], this.w['lnfB'], T, D);
    return linear(lnf, this.w['lmHead'], this.w['lmBias'], T, D, V);
  }

  generate(prompt: string, maxNewTokens = 80, temperature = 0.7): string {
    const ids = this.tokenizer.encode(prompt);
    const outIds: number[] = [];
    const V = this.cfg.vocabSize;

    for (let s = 0; s < maxNewTokens; s += 1) {
      const ctx = ids.slice(-this.cfg.blockSize);
      const logits = this.forward(ctx);
      const last = logits.slice((ctx.length - 1) * V, ctx.length * V).map((v) => v / temperature);
      const probs = softmax(last);
      let r = Math.random();
      let pick = 0;
      for (let i = 0; i < probs.length; i += 1) {
        r -= probs[i];
        if (r <= 0) {
          pick = i;
          break;
        }
      }
      ids.push(pick);
      outIds.push(pick);
    }
    return prompt + this.tokenizer.decode(outIds);
  }
}
`;
	const trainTs = `// Generated by Fold AI Studio
// Quick runner to load the exported checkpoint and test generation locally.
// Run with: npx tsx ${baseDir}/train.ts

import fs from 'node:fs';
import path from 'node:path';
import { FoldModel, type FoldWeights } from './model';

const weightsPath = path.resolve(__dirname, 'weights.json');
const checkpoint = JSON.parse(fs.readFileSync(weightsPath, 'utf8')) as FoldWeights;
const model = new FoldModel(checkpoint);

const prompt = process.argv.slice(2).join(' ') || model.tokenizer.chars.slice(0, 6).join('');
console.log(model.generate(prompt, 96, 0.7));
`;
	const modelPy = `# Generated by Fold AI Studio
# Standalone PyTorch architecture matching ${modelConfig.name}

import json
import math
import torch
import torch.nn as nn
import torch.nn.functional as F


class CausalSelfAttention(nn.Module):
    def __init__(self, n_embd: int, n_head: int, block_size: int):
        super().__init__()
        assert n_embd % n_head == 0
        self.n_head = n_head
        self.head_dim = n_embd // n_head
        self.wq = nn.Linear(n_embd, n_embd)
        self.wk = nn.Linear(n_embd, n_embd)
        self.wv = nn.Linear(n_embd, n_embd)
        self.wo = nn.Linear(n_embd, n_embd)
        self.register_buffer("mask", torch.tril(torch.ones(block_size, block_size)).view(1, 1, block_size, block_size))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        b, t, c = x.size()
        q = self.wq(x).view(b, t, self.n_head, self.head_dim).transpose(1, 2)
        k = self.wk(x).view(b, t, self.n_head, self.head_dim).transpose(1, 2)
        v = self.wv(x).view(b, t, self.n_head, self.head_dim).transpose(1, 2)
        att = (q @ k.transpose(-2, -1)) / math.sqrt(self.head_dim)
        att = att.masked_fill(self.mask[:, :, :t, :t] == 0, float("-inf"))
        att = F.softmax(att, dim=-1)
        y = (att @ v).transpose(1, 2).contiguous().view(b, t, c)
        return self.wo(y)


class TransformerBlock(nn.Module):
    def __init__(self, n_embd: int, n_head: int, block_size: int, ffn_mult: int, activation: str):
        super().__init__()
        self.ln1 = nn.LayerNorm(n_embd)
        self.attn = CausalSelfAttention(n_embd, n_head, block_size)
        self.ln2 = nn.LayerNorm(n_embd)
        hidden = n_embd * ffn_mult
        act_layer: nn.Module = nn.GELU(approximate="tanh")
        if activation == "relu":
            act_layer = nn.ReLU()
        elif activation == "tanh":
            act_layer = nn.Tanh()
        self.ffn = nn.Sequential(nn.Linear(n_embd, hidden), act_layer, nn.Linear(hidden, n_embd))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = x + self.attn(self.ln1(x))
        x = x + self.ffn(self.ln2(x))
        return x


class FoldTransformer(nn.Module):
    def __init__(self, config: dict):
        super().__init__()
        self.block_size = config["blockSize"]
        n_embd = config["nEmbd"]
        self.tok_emb = nn.Embedding(config["vocabSize"], n_embd)
        self.pos_emb = nn.Embedding(self.block_size, n_embd)
        self.blocks = nn.ModuleList([
            TransformerBlock(n_embd, config["nHead"], self.block_size, config["ffnMult"], config["activation"])
            for _ in range(config["nLayers"])
        ])
        self.ln_f = nn.LayerNorm(n_embd)
        self.lm_head = nn.Linear(n_embd, config["vocabSize"])

    def forward(self, idx: torch.Tensor) -> torch.Tensor:
        _, t = idx.size()
        pos = torch.arange(0, t, dtype=torch.long, device=idx.device)
        x = self.tok_emb(idx) + self.pos_emb(pos)
        for block in self.blocks:
            x = block(x)
        return self.lm_head(self.ln_f(x))


if __name__ == "__main__":
    with open("config.json", "r", encoding="utf-8") as f:
        cfg = json.load(f)["model"]
    model = FoldTransformer(cfg)
    params = sum(p.numel() for p in model.parameters())
    print(f"Loaded {cfg['name']} with {params:,} parameters")
`;
	const weightsLabel = binaryWeightsInfo ? `Binary Float32Array weights at \`public${binaryWeightsInfo.url}\` (${(binaryWeightsInfo.bytes / 1048576).toFixed(2)} MB)` : `Trained weights checkpoint (${checkpoint.tokensSeen.toLocaleString()} tokens seen)`;
	const readme = `# ${modelConfig.name}

Built from scratch inside **Fold AI Studio** with zero external ML dependencies in TypeScript, plus a matching PyTorch architecture definition.

## Architecture Summary

| Property | Value |
| --- | --- |
| Total Parameters | ${paramInfo.total.toLocaleString()} |
| Vocabulary Size | ${modelConfig.vocabSize} characters |
| Context Window | ${modelConfig.blockSize} tokens |
| Transformer Layers | ${modelConfig.nLayers} |
| Attention Heads | ${modelConfig.nHead} |
| Embedding Width | ${modelConfig.nEmbd} |
| FFN Expansion | ${modelConfig.ffnMult}x (${modelConfig.nEmbd * modelConfig.ffnMult}) |
| Activation | ${modelConfig.activation.toUpperCase()} |
| Optimizer | ${trainingConfig.optimizer.toUpperCase()} (lr=${trainingConfig.learningRate}) |
| Training Step | ${checkpoint.step} |
| Final Train Loss | ${finalLossStr} |
| Final Val Loss | ${valLossStr} |

## Files

- \`model.ts\` — Standalone zero-dependency TypeScript inference engine
- \`tokenizer.ts\` — Character tokenizer matching the exported vocabulary
- \`train.ts\` — CLI script to run inference against \`weights.json\`
- \`model.py\` — Matching PyTorch module definition
- \`config.json\` — Architecture and training hyperparameters
- \`weights.json\` — ${weightsLabel}

## Quick Start

\`\`\`bash
npx tsx ${baseDir}/train.ts "Your prompt here"
\`\`\`
`;
	const weightsContent = binaryWeightsInfo ? JSON.stringify({
		format: "fold-ai-binary-ref-v1",
		weightsUrl: binaryWeightsInfo.url,
		publicPath: `public${binaryWeightsInfo.url}`,
		bytes: binaryWeightsInfo.bytes,
		dtype: "float32-le",
		parameterCount: paramInfo.total,
		step: checkpoint.step,
		tokensSeen: checkpoint.tokensSeen,
		lastTrainLoss: checkpoint.lastTrainLoss,
		lastValLoss: checkpoint.lastValLoss
	}, null, 2) : JSON.stringify(checkpoint, null, 2);
	return [
		{
			path: `${baseDir}/README.md`,
			language: "markdown",
			description: "Model card with architecture stats and usage guide",
			content: readme
		},
		{
			path: `${baseDir}/model.ts`,
			language: "typescript",
			description: "Standalone zero-dependency TypeScript transformer runner",
			content: modelTs
		},
		{
			path: `${baseDir}/tokenizer.ts`,
			language: "typescript",
			description: "Deterministic character tokenizer bound to trained vocab",
			content: tokenizerTs
		},
		{
			path: `${baseDir}/train.ts`,
			language: "typescript",
			description: "CLI runner loading weights.json for local generation",
			content: trainTs
		},
		{
			path: `${baseDir}/model.py`,
			language: "python",
			description: "Matching PyTorch implementation of the same architecture",
			content: modelPy
		},
		{
			path: `${baseDir}/config.json`,
			language: "json",
			description: "Serialized architecture and training configuration",
			content: configJson
		},
		{
			path: `${baseDir}/weights.json`,
			language: "json",
			description: binaryWeightsInfo ? `Binary checkpoint manifest (${(binaryWeightsInfo.bytes / 1048576).toFixed(2)} MB Float32)` : `Trained checkpoint (${checkpoint.step} steps)`,
			content: weightsContent
		}
	];
}
// src/ml/pretrained.ts
var PRETRAINED_META = {
	presetId: "fold-logic",
	weightsUrl: "/models/fold-core-1m.bin",
	bytes: 4235760,
	parameterCount: 1058940,
	sample: "Q: How does attention wel dork?\nA: A: I am ling terat scay corurenser bund entend locrocks",
	modelConfig: {
		"name": "Fold Core 1M",
		"slug": "fold-core-1m",
		"vocabSize": 60,
		"blockSize": 48,
		"nLayers": 4,
		"nHead": 8,
		"nEmbd": 160,
		"ffnMult": 3,
		"activation": "gelu",
		"seed": 2026
	},
	trainingConfig: {
		"optimizer": "adamw",
		"learningRate": .0014,
		"weightDecay": .001,
		"gradClip": 1,
		"batchSize": 1,
		"warmupSteps": 16,
		"maxSteps": 2340,
		"lrSchedule": "cosine",
		"evalInterval": 60,
		"sampleInterval": 60
	},
	tokenizer: { "chars": [
		"\n",
		" ",
		"!",
		"'",
		",",
		"-",
		".",
		"1",
		"3",
		":",
		";",
		"?",
		"@",
		"A",
		"C",
		"D",
		"E",
		"F",
		"G",
		"H",
		"I",
		"J",
		"K",
		"L",
		"M",
		"N",
		"O",
		"Q",
		"R",
		"S",
		"T",
		"U",
		"V",
		"W",
		"Y",
		"a",
		"b",
		"c",
		"d",
		"e",
		"f",
		"g",
		"h",
		"i",
		"k",
		"l",
		"m",
		"n",
		"o",
		"p",
		"q",
		"r",
		"s",
		"t",
		"u",
		"v",
		"w",
		"x",
		"y",
		"z"
	] },
	step: 2340,
	tokensSeen: 112320,
	lastTrainLoss: 1.4646488096317085,
	lastValLoss: 1.5393,
	history: [
		{
			"step": 1,
			"trainLoss": 4.3431,
			"valLoss": 3.9789,
			"gradNorm": 17.6164,
			"learningRate": 87e-6,
			"tokensSeen": 48,
			"msPerStep": 682.2
		},
		{
			"step": 6,
			"trainLoss": 3.3641,
			"valLoss": null,
			"gradNorm": 3.3552,
			"learningRate": 525e-6,
			"tokensSeen": 288,
			"msPerStep": 431.7
		},
		{
			"step": 12,
			"trainLoss": 3.3587,
			"valLoss": null,
			"gradNorm": 1.9616,
			"learningRate": .00105,
			"tokensSeen": 576,
			"msPerStep": 390
		},
		{
			"step": 18,
			"trainLoss": 2.9611,
			"valLoss": null,
			"gradNorm": 3.4925,
			"learningRate": .0014,
			"tokensSeen": 864,
			"msPerStep": 372.3
		},
		{
			"step": 24,
			"trainLoss": 3.3262,
			"valLoss": null,
			"gradNorm": 2.4933,
			"learningRate": .001399,
			"tokensSeen": 1152,
			"msPerStep": 390.7
		},
		{
			"step": 30,
			"trainLoss": 2.9556,
			"valLoss": null,
			"gradNorm": 2.9033,
			"learningRate": .001398,
			"tokensSeen": 1440,
			"msPerStep": 387.6
		},
		{
			"step": 36,
			"trainLoss": 2.8188,
			"valLoss": null,
			"gradNorm": 3.1802,
			"learningRate": .001396,
			"tokensSeen": 1728,
			"msPerStep": 339.3
		},
		{
			"step": 42,
			"trainLoss": 3.1326,
			"valLoss": null,
			"gradNorm": 2.8561,
			"learningRate": .001393,
			"tokensSeen": 2016,
			"msPerStep": 342.7
		},
		{
			"step": 48,
			"trainLoss": 3.0022,
			"valLoss": null,
			"gradNorm": 3.3843,
			"learningRate": .001389,
			"tokensSeen": 2304,
			"msPerStep": 360
		},
		{
			"step": 54,
			"trainLoss": 3.1126,
			"valLoss": null,
			"gradNorm": 3.316,
			"learningRate": .001385,
			"tokensSeen": 2592,
			"msPerStep": 365.9
		},
		{
			"step": 60,
			"trainLoss": 2.5015,
			"valLoss": 2.9287,
			"gradNorm": 2.2721,
			"learningRate": .001379,
			"tokensSeen": 2880,
			"msPerStep": 363
		},
		{
			"step": 66,
			"trainLoss": 2.7439,
			"valLoss": null,
			"gradNorm": 2.9565,
			"learningRate": .001373,
			"tokensSeen": 3168,
			"msPerStep": 320.1
		},
		{
			"step": 72,
			"trainLoss": 2.6593,
			"valLoss": null,
			"gradNorm": 3.0096,
			"learningRate": .001366,
			"tokensSeen": 3456,
			"msPerStep": 314.9
		},
		{
			"step": 78,
			"trainLoss": 2.7245,
			"valLoss": null,
			"gradNorm": 3.0966,
			"learningRate": .001358,
			"tokensSeen": 3744,
			"msPerStep": 327.5
		},
		{
			"step": 84,
			"trainLoss": 2.6333,
			"valLoss": null,
			"gradNorm": 2.737,
			"learningRate": .00135,
			"tokensSeen": 4032,
			"msPerStep": 335.2
		},
		{
			"step": 90,
			"trainLoss": 2.5706,
			"valLoss": null,
			"gradNorm": 2.7334,
			"learningRate": .001341,
			"tokensSeen": 4320,
			"msPerStep": 359.1
		},
		{
			"step": 96,
			"trainLoss": 2.1639,
			"valLoss": null,
			"gradNorm": 2.6146,
			"learningRate": .001331,
			"tokensSeen": 4608,
			"msPerStep": 357.6
		},
		{
			"step": 102,
			"trainLoss": 2.6948,
			"valLoss": null,
			"gradNorm": 2.7006,
			"learningRate": .00132,
			"tokensSeen": 4896,
			"msPerStep": 387
		},
		{
			"step": 108,
			"trainLoss": 2.9649,
			"valLoss": null,
			"gradNorm": 2.6521,
			"learningRate": .001309,
			"tokensSeen": 5184,
			"msPerStep": 372.1
		},
		{
			"step": 114,
			"trainLoss": 2.4198,
			"valLoss": null,
			"gradNorm": 2.8202,
			"learningRate": .001296,
			"tokensSeen": 5472,
			"msPerStep": 362
		},
		{
			"step": 120,
			"trainLoss": 2.6431,
			"valLoss": 2.9183,
			"gradNorm": 2.716,
			"learningRate": .001284,
			"tokensSeen": 5760,
			"msPerStep": 321.1
		},
		{
			"step": 126,
			"trainLoss": 2.4017,
			"valLoss": null,
			"gradNorm": 2.6354,
			"learningRate": .00127,
			"tokensSeen": 6048,
			"msPerStep": 347.4
		},
		{
			"step": 132,
			"trainLoss": 2.8491,
			"valLoss": null,
			"gradNorm": 2.2217,
			"learningRate": .001256,
			"tokensSeen": 6336,
			"msPerStep": 331.4
		},
		{
			"step": 138,
			"trainLoss": 2.2891,
			"valLoss": null,
			"gradNorm": 2.3426,
			"learningRate": .001241,
			"tokensSeen": 6624,
			"msPerStep": 346.1
		},
		{
			"step": 144,
			"trainLoss": 2.7753,
			"valLoss": null,
			"gradNorm": 2.3844,
			"learningRate": .001226,
			"tokensSeen": 6912,
			"msPerStep": 348.2
		},
		{
			"step": 150,
			"trainLoss": 2.5737,
			"valLoss": null,
			"gradNorm": 2.5799,
			"learningRate": .00121,
			"tokensSeen": 7200,
			"msPerStep": 405.2
		},
		{
			"step": 156,
			"trainLoss": 2.5722,
			"valLoss": null,
			"gradNorm": 2.5734,
			"learningRate": .001194,
			"tokensSeen": 7488,
			"msPerStep": 398
		},
		{
			"step": 162,
			"trainLoss": 2.4065,
			"valLoss": null,
			"gradNorm": 2.3098,
			"learningRate": .001177,
			"tokensSeen": 7776,
			"msPerStep": 375.2
		},
		{
			"step": 168,
			"trainLoss": 2.2974,
			"valLoss": null,
			"gradNorm": 2.6599,
			"learningRate": .001159,
			"tokensSeen": 8064,
			"msPerStep": 389.7
		},
		{
			"step": 174,
			"trainLoss": 1.8439,
			"valLoss": null,
			"gradNorm": 2.6315,
			"learningRate": .001141,
			"tokensSeen": 8352,
			"msPerStep": 394.7
		},
		{
			"step": 180,
			"trainLoss": 2.8188,
			"valLoss": 2.7205,
			"gradNorm": 2.499,
			"learningRate": .001122,
			"tokensSeen": 8640,
			"msPerStep": 352.7
		},
		{
			"step": 186,
			"trainLoss": 2.1231,
			"valLoss": null,
			"gradNorm": 2.8658,
			"learningRate": .001103,
			"tokensSeen": 8928,
			"msPerStep": 348.5
		},
		{
			"step": 192,
			"trainLoss": 2.596,
			"valLoss": null,
			"gradNorm": 2.4106,
			"learningRate": .001084,
			"tokensSeen": 9216,
			"msPerStep": 360.8
		},
		{
			"step": 198,
			"trainLoss": 2.2535,
			"valLoss": null,
			"gradNorm": 2.8683,
			"learningRate": .001064,
			"tokensSeen": 9504,
			"msPerStep": 390.7
		},
		{
			"step": 204,
			"trainLoss": 2.733,
			"valLoss": null,
			"gradNorm": 3.9696,
			"learningRate": .001044,
			"tokensSeen": 9792,
			"msPerStep": 377.3
		},
		{
			"step": 210,
			"trainLoss": 2.6012,
			"valLoss": null,
			"gradNorm": 3.1349,
			"learningRate": .001023,
			"tokensSeen": 10080,
			"msPerStep": 365.9
		},
		{
			"step": 216,
			"trainLoss": 1.9569,
			"valLoss": null,
			"gradNorm": 2.4414,
			"learningRate": .001002,
			"tokensSeen": 10368,
			"msPerStep": 390.6
		},
		{
			"step": 222,
			"trainLoss": 2.1862,
			"valLoss": null,
			"gradNorm": 2.8267,
			"learningRate": 981e-6,
			"tokensSeen": 10656,
			"msPerStep": 349.6
		},
		{
			"step": 228,
			"trainLoss": 1.5379,
			"valLoss": null,
			"gradNorm": 2.5059,
			"learningRate": 96e-5,
			"tokensSeen": 10944,
			"msPerStep": 389.8
		},
		{
			"step": 234,
			"trainLoss": 1.687,
			"valLoss": null,
			"gradNorm": 3.7078,
			"learningRate": 938e-6,
			"tokensSeen": 11232,
			"msPerStep": 364.7
		},
		{
			"step": 240,
			"trainLoss": 2.0352,
			"valLoss": 2.7161,
			"gradNorm": 3.6693,
			"learningRate": 916e-6,
			"tokensSeen": 11520,
			"msPerStep": 332.4
		},
		{
			"step": 246,
			"trainLoss": 2.1139,
			"valLoss": null,
			"gradNorm": 3.6021,
			"learningRate": 894e-6,
			"tokensSeen": 11808,
			"msPerStep": 342.7
		},
		{
			"step": 252,
			"trainLoss": 2.5032,
			"valLoss": null,
			"gradNorm": 2.8822,
			"learningRate": 872e-6,
			"tokensSeen": 12096,
			"msPerStep": 354.6
		},
		{
			"step": 258,
			"trainLoss": 2.1507,
			"valLoss": null,
			"gradNorm": 4.3346,
			"learningRate": 849e-6,
			"tokensSeen": 12384,
			"msPerStep": 395.6
		},
		{
			"step": 264,
			"trainLoss": 1.9951,
			"valLoss": null,
			"gradNorm": 2.5233,
			"learningRate": 827e-6,
			"tokensSeen": 12672,
			"msPerStep": 383.3
		},
		{
			"step": 270,
			"trainLoss": 1.8151,
			"valLoss": null,
			"gradNorm": 2.701,
			"learningRate": 804e-6,
			"tokensSeen": 12960,
			"msPerStep": 385.1
		},
		{
			"step": 276,
			"trainLoss": 2.6256,
			"valLoss": null,
			"gradNorm": 4.2111,
			"learningRate": 781e-6,
			"tokensSeen": 13248,
			"msPerStep": 394.4
		},
		{
			"step": 282,
			"trainLoss": 2.4126,
			"valLoss": null,
			"gradNorm": 2.842,
			"learningRate": 759e-6,
			"tokensSeen": 13536,
			"msPerStep": 360.6
		},
		{
			"step": 288,
			"trainLoss": 2.2589,
			"valLoss": null,
			"gradNorm": 2.7146,
			"learningRate": 736e-6,
			"tokensSeen": 13824,
			"msPerStep": 370
		},
		{
			"step": 294,
			"trainLoss": 1.4945,
			"valLoss": null,
			"gradNorm": 3.2629,
			"learningRate": 713e-6,
			"tokensSeen": 14112,
			"msPerStep": 354.6
		},
		{
			"step": 300,
			"trainLoss": 1.8406,
			"valLoss": 2.624,
			"gradNorm": 2.8388,
			"learningRate": 691e-6,
			"tokensSeen": 14400,
			"msPerStep": 362.6
		},
		{
			"step": 306,
			"trainLoss": 2.2164,
			"valLoss": null,
			"gradNorm": 3.2204,
			"learningRate": 668e-6,
			"tokensSeen": 14688,
			"msPerStep": 390.9
		},
		{
			"step": 312,
			"trainLoss": 2.2511,
			"valLoss": null,
			"gradNorm": 4.1022,
			"learningRate": 646e-6,
			"tokensSeen": 14976,
			"msPerStep": 399.8
		},
		{
			"step": 318,
			"trainLoss": 2.2637,
			"valLoss": null,
			"gradNorm": 4.0973,
			"learningRate": 624e-6,
			"tokensSeen": 15264,
			"msPerStep": 351.5
		},
		{
			"step": 324,
			"trainLoss": 1.5596,
			"valLoss": null,
			"gradNorm": 3.0305,
			"learningRate": 602e-6,
			"tokensSeen": 15552,
			"msPerStep": 388.1
		},
		{
			"step": 330,
			"trainLoss": 1.9676,
			"valLoss": null,
			"gradNorm": 3.8569,
			"learningRate": 58e-5,
			"tokensSeen": 15840,
			"msPerStep": 351.1
		},
		{
			"step": 336,
			"trainLoss": 1.5805,
			"valLoss": null,
			"gradNorm": 3.823,
			"learningRate": 559e-6,
			"tokensSeen": 16128,
			"msPerStep": 353.7
		},
		{
			"step": 342,
			"trainLoss": 1.3625,
			"valLoss": null,
			"gradNorm": 3.6751,
			"learningRate": 538e-6,
			"tokensSeen": 16416,
			"msPerStep": 334.9
		},
		{
			"step": 348,
			"trainLoss": 1.6789,
			"valLoss": null,
			"gradNorm": 3.4332,
			"learningRate": 517e-6,
			"tokensSeen": 16704,
			"msPerStep": 334
		},
		{
			"step": 354,
			"trainLoss": 1.5832,
			"valLoss": null,
			"gradNorm": 3.6653,
			"learningRate": 496e-6,
			"tokensSeen": 16992,
			"msPerStep": 386.6
		},
		{
			"step": 360,
			"trainLoss": 1.9876,
			"valLoss": 2.5679,
			"gradNorm": 3.34,
			"learningRate": 476e-6,
			"tokensSeen": 17280,
			"msPerStep": 329.5
		},
		{
			"step": 366,
			"trainLoss": 1.9973,
			"valLoss": null,
			"gradNorm": 3.3255,
			"learningRate": 456e-6,
			"tokensSeen": 17568,
			"msPerStep": 382.3
		},
		{
			"step": 372,
			"trainLoss": 1.3875,
			"valLoss": null,
			"gradNorm": 3.2813,
			"learningRate": 437e-6,
			"tokensSeen": 17856,
			"msPerStep": 316.5
		},
		{
			"step": 378,
			"trainLoss": 1.5391,
			"valLoss": null,
			"gradNorm": 3.2727,
			"learningRate": 418e-6,
			"tokensSeen": 18144,
			"msPerStep": 341.2
		},
		{
			"step": 384,
			"trainLoss": 1.5317,
			"valLoss": null,
			"gradNorm": 4.031,
			"learningRate": 399e-6,
			"tokensSeen": 18432,
			"msPerStep": 361.6
		},
		{
			"step": 390,
			"trainLoss": 1.6802,
			"valLoss": null,
			"gradNorm": 3.5055,
			"learningRate": 381e-6,
			"tokensSeen": 18720,
			"msPerStep": 368
		},
		{
			"step": 396,
			"trainLoss": 1.5575,
			"valLoss": null,
			"gradNorm": 4.8338,
			"learningRate": 363e-6,
			"tokensSeen": 19008,
			"msPerStep": 356.1
		},
		{
			"step": 402,
			"trainLoss": 1.4993,
			"valLoss": null,
			"gradNorm": 4.0709,
			"learningRate": 346e-6,
			"tokensSeen": 19296,
			"msPerStep": 355.3
		},
		{
			"step": 408,
			"trainLoss": 1.3714,
			"valLoss": null,
			"gradNorm": 4.3112,
			"learningRate": 33e-5,
			"tokensSeen": 19584,
			"msPerStep": 394
		},
		{
			"step": 414,
			"trainLoss": 1.6172,
			"valLoss": null,
			"gradNorm": 5.2405,
			"learningRate": 314e-6,
			"tokensSeen": 19872,
			"msPerStep": 333.9
		},
		{
			"step": 420,
			"trainLoss": 2.4836,
			"valLoss": 2.6146,
			"gradNorm": 5.8933,
			"learningRate": 299e-6,
			"tokensSeen": 20160,
			"msPerStep": 353.2
		},
		{
			"step": 426,
			"trainLoss": 2.2718,
			"valLoss": null,
			"gradNorm": 6.4163,
			"learningRate": 284e-6,
			"tokensSeen": 20448,
			"msPerStep": 349.8
		},
		{
			"step": 432,
			"trainLoss": 1.304,
			"valLoss": null,
			"gradNorm": 3.9957,
			"learningRate": 27e-5,
			"tokensSeen": 20736,
			"msPerStep": 341.6
		},
		{
			"step": 438,
			"trainLoss": 1.7224,
			"valLoss": null,
			"gradNorm": 4.1395,
			"learningRate": 256e-6,
			"tokensSeen": 21024,
			"msPerStep": 405.6
		},
		{
			"step": 444,
			"trainLoss": 1.0329,
			"valLoss": null,
			"gradNorm": 3.0094,
			"learningRate": 244e-6,
			"tokensSeen": 21312,
			"msPerStep": 363.4
		},
		{
			"step": 450,
			"trainLoss": 2.1149,
			"valLoss": null,
			"gradNorm": 5.3328,
			"learningRate": 231e-6,
			"tokensSeen": 21600,
			"msPerStep": 351.1
		},
		{
			"step": 456,
			"trainLoss": 1.2886,
			"valLoss": null,
			"gradNorm": 4.6703,
			"learningRate": 22e-5,
			"tokensSeen": 21888,
			"msPerStep": 327.5
		},
		{
			"step": 462,
			"trainLoss": 1.289,
			"valLoss": null,
			"gradNorm": 4.1603,
			"learningRate": 209e-6,
			"tokensSeen": 22176,
			"msPerStep": 365.1
		},
		{
			"step": 468,
			"trainLoss": 1.7988,
			"valLoss": null,
			"gradNorm": 4.6812,
			"learningRate": 199e-6,
			"tokensSeen": 22464,
			"msPerStep": 356.5
		},
		{
			"step": 474,
			"trainLoss": 1.6482,
			"valLoss": null,
			"gradNorm": 4.5858,
			"learningRate": 19e-5,
			"tokensSeen": 22752,
			"msPerStep": 369.4
		},
		{
			"step": 480,
			"trainLoss": 1.4156,
			"valLoss": 2.7317,
			"gradNorm": 4.5226,
			"learningRate": 182e-6,
			"tokensSeen": 23040,
			"msPerStep": 363.2
		},
		{
			"step": 486,
			"trainLoss": 1.0028,
			"valLoss": null,
			"gradNorm": 4.364,
			"learningRate": 174e-6,
			"tokensSeen": 23328,
			"msPerStep": 340.2
		},
		{
			"step": 492,
			"trainLoss": 1.1989,
			"valLoss": null,
			"gradNorm": 4.7088,
			"learningRate": 167e-6,
			"tokensSeen": 23616,
			"msPerStep": 355.2
		},
		{
			"step": 498,
			"trainLoss": 1.4554,
			"valLoss": null,
			"gradNorm": 4.7323,
			"learningRate": 161e-6,
			"tokensSeen": 23904,
			"msPerStep": 347.6
		},
		{
			"step": 504,
			"trainLoss": 1.6123,
			"valLoss": null,
			"gradNorm": 4.2066,
			"learningRate": 155e-6,
			"tokensSeen": 24192,
			"msPerStep": 343.4
		},
		{
			"step": 510,
			"trainLoss": 1.6949,
			"valLoss": null,
			"gradNorm": 5.1591,
			"learningRate": 151e-6,
			"tokensSeen": 24480,
			"msPerStep": 354
		},
		{
			"step": 516,
			"trainLoss": 1.0388,
			"valLoss": null,
			"gradNorm": 4.0754,
			"learningRate": 147e-6,
			"tokensSeen": 24768,
			"msPerStep": 342
		},
		{
			"step": 522,
			"trainLoss": 1.0612,
			"valLoss": null,
			"gradNorm": 3.9427,
			"learningRate": 144e-6,
			"tokensSeen": 25056,
			"msPerStep": 347
		},
		{
			"step": 528,
			"trainLoss": .7543,
			"valLoss": null,
			"gradNorm": 3.2885,
			"learningRate": 142e-6,
			"tokensSeen": 25344,
			"msPerStep": 390.6
		},
		{
			"step": 534,
			"trainLoss": 1.1543,
			"valLoss": null,
			"gradNorm": 4.4982,
			"learningRate": 141e-6,
			"tokensSeen": 25632,
			"msPerStep": 334.3
		},
		{
			"step": 540,
			"trainLoss": 1.3409,
			"valLoss": 2.784,
			"gradNorm": 4.4102,
			"learningRate": 14e-5,
			"tokensSeen": 25920,
			"msPerStep": 388.7
		},
		{
			"step": 546,
			"trainLoss": 3.052,
			"valLoss": null,
			"gradNorm": 6.9971,
			"learningRate": 4e-4,
			"tokensSeen": 26208,
			"msPerStep": 363.1
		},
		{
			"step": 552,
			"trainLoss": 2.5889,
			"valLoss": null,
			"gradNorm": 6.8713,
			"learningRate": 8e-4,
			"tokensSeen": 26496,
			"msPerStep": 345.3
		},
		{
			"step": 558,
			"trainLoss": 2.6545,
			"valLoss": null,
			"gradNorm": 6.7869,
			"learningRate": 8e-4,
			"tokensSeen": 26784,
			"msPerStep": 385.8
		},
		{
			"step": 564,
			"trainLoss": 1.3164,
			"valLoss": null,
			"gradNorm": 3.669,
			"learningRate": 799e-6,
			"tokensSeen": 27072,
			"msPerStep": 353
		},
		{
			"step": 570,
			"trainLoss": 2.693,
			"valLoss": null,
			"gradNorm": 4.5258,
			"learningRate": 797e-6,
			"tokensSeen": 27360,
			"msPerStep": 323
		},
		{
			"step": 576,
			"trainLoss": 2.4463,
			"valLoss": null,
			"gradNorm": 4.6269,
			"learningRate": 794e-6,
			"tokensSeen": 27648,
			"msPerStep": 374.3
		},
		{
			"step": 582,
			"trainLoss": 2.9959,
			"valLoss": null,
			"gradNorm": 4.3477,
			"learningRate": 791e-6,
			"tokensSeen": 27936,
			"msPerStep": 389.7
		},
		{
			"step": 588,
			"trainLoss": 2.6419,
			"valLoss": null,
			"gradNorm": 5.0384,
			"learningRate": 787e-6,
			"tokensSeen": 28224,
			"msPerStep": 345
		},
		{
			"step": 594,
			"trainLoss": 2.3364,
			"valLoss": null,
			"gradNorm": 3.8208,
			"learningRate": 782e-6,
			"tokensSeen": 28512,
			"msPerStep": 324.4
		},
		{
			"step": 600,
			"trainLoss": 2.4314,
			"valLoss": 2.4974,
			"gradNorm": 3.3001,
			"learningRate": 777e-6,
			"tokensSeen": 28800,
			"msPerStep": 351.6
		},
		{
			"step": 606,
			"trainLoss": 2.7148,
			"valLoss": null,
			"gradNorm": 3.7574,
			"learningRate": 77e-5,
			"tokensSeen": 29088,
			"msPerStep": 368.2
		},
		{
			"step": 612,
			"trainLoss": 2.3033,
			"valLoss": null,
			"gradNorm": 3.4944,
			"learningRate": 763e-6,
			"tokensSeen": 29376,
			"msPerStep": 405.7
		},
		{
			"step": 618,
			"trainLoss": 2.1181,
			"valLoss": null,
			"gradNorm": 6.2993,
			"learningRate": 756e-6,
			"tokensSeen": 29664,
			"msPerStep": 367.3
		},
		{
			"step": 624,
			"trainLoss": 2.7807,
			"valLoss": null,
			"gradNorm": 4.1602,
			"learningRate": 748e-6,
			"tokensSeen": 29952,
			"msPerStep": 391.3
		},
		{
			"step": 630,
			"trainLoss": 1.1125,
			"valLoss": null,
			"gradNorm": 3.5671,
			"learningRate": 739e-6,
			"tokensSeen": 30240,
			"msPerStep": 385.6
		},
		{
			"step": 636,
			"trainLoss": 2.246,
			"valLoss": null,
			"gradNorm": 3.4913,
			"learningRate": 729e-6,
			"tokensSeen": 30528,
			"msPerStep": 366
		},
		{
			"step": 642,
			"trainLoss": 2.0439,
			"valLoss": null,
			"gradNorm": 4.5786,
			"learningRate": 719e-6,
			"tokensSeen": 30816,
			"msPerStep": 404.8
		},
		{
			"step": 648,
			"trainLoss": 1.2883,
			"valLoss": null,
			"gradNorm": 3.9281,
			"learningRate": 708e-6,
			"tokensSeen": 31104,
			"msPerStep": 353.9
		},
		{
			"step": 654,
			"trainLoss": .9838,
			"valLoss": null,
			"gradNorm": 3.4079,
			"learningRate": 697e-6,
			"tokensSeen": 31392,
			"msPerStep": 348.6
		},
		{
			"step": 660,
			"trainLoss": 1.8111,
			"valLoss": 2.4818,
			"gradNorm": 4.5642,
			"learningRate": 685e-6,
			"tokensSeen": 31680,
			"msPerStep": 352.5
		},
		{
			"step": 666,
			"trainLoss": 2.7248,
			"valLoss": null,
			"gradNorm": 5.3316,
			"learningRate": 672e-6,
			"tokensSeen": 31968,
			"msPerStep": 398.6
		},
		{
			"step": 672,
			"trainLoss": 1.7208,
			"valLoss": null,
			"gradNorm": 4.6758,
			"learningRate": 659e-6,
			"tokensSeen": 32256,
			"msPerStep": 347.9
		},
		{
			"step": 678,
			"trainLoss": 2.0977,
			"valLoss": null,
			"gradNorm": 4.4006,
			"learningRate": 646e-6,
			"tokensSeen": 32544,
			"msPerStep": 353.4
		},
		{
			"step": 684,
			"trainLoss": 1.1643,
			"valLoss": null,
			"gradNorm": 3.9865,
			"learningRate": 632e-6,
			"tokensSeen": 32832,
			"msPerStep": 388.2
		},
		{
			"step": 690,
			"trainLoss": 2.5734,
			"valLoss": null,
			"gradNorm": 5.5296,
			"learningRate": 618e-6,
			"tokensSeen": 33120,
			"msPerStep": 379.2
		},
		{
			"step": 696,
			"trainLoss": 1.1967,
			"valLoss": null,
			"gradNorm": 3.8022,
			"learningRate": 603e-6,
			"tokensSeen": 33408,
			"msPerStep": 394.1
		},
		{
			"step": 702,
			"trainLoss": 2.3052,
			"valLoss": null,
			"gradNorm": 4.395,
			"learningRate": 588e-6,
			"tokensSeen": 33696,
			"msPerStep": 381
		},
		{
			"step": 708,
			"trainLoss": 1.1975,
			"valLoss": null,
			"gradNorm": 4.9011,
			"learningRate": 573e-6,
			"tokensSeen": 33984,
			"msPerStep": 336.7
		},
		{
			"step": 714,
			"trainLoss": 2.5034,
			"valLoss": null,
			"gradNorm": 5.0255,
			"learningRate": 557e-6,
			"tokensSeen": 34272,
			"msPerStep": 395.8
		},
		{
			"step": 720,
			"trainLoss": 1.1814,
			"valLoss": 2.457,
			"gradNorm": 3.2835,
			"learningRate": 541e-6,
			"tokensSeen": 34560,
			"msPerStep": 368.7
		},
		{
			"step": 726,
			"trainLoss": 1.4748,
			"valLoss": null,
			"gradNorm": 4.0803,
			"learningRate": 525e-6,
			"tokensSeen": 34848,
			"msPerStep": 323.8
		},
		{
			"step": 732,
			"trainLoss": 2.0551,
			"valLoss": null,
			"gradNorm": 4.154,
			"learningRate": 509e-6,
			"tokensSeen": 35136,
			"msPerStep": 395.6
		},
		{
			"step": 738,
			"trainLoss": 2.0286,
			"valLoss": null,
			"gradNorm": 4.6703,
			"learningRate": 492e-6,
			"tokensSeen": 35424,
			"msPerStep": 330.1
		},
		{
			"step": 744,
			"trainLoss": 1.6415,
			"valLoss": null,
			"gradNorm": 5.0232,
			"learningRate": 476e-6,
			"tokensSeen": 35712,
			"msPerStep": 319
		},
		{
			"step": 750,
			"trainLoss": 1.8043,
			"valLoss": null,
			"gradNorm": 5.7158,
			"learningRate": 459e-6,
			"tokensSeen": 36e3,
			"msPerStep": 400.6
		},
		{
			"step": 756,
			"trainLoss": 1.6697,
			"valLoss": null,
			"gradNorm": 5.1144,
			"learningRate": 443e-6,
			"tokensSeen": 36288,
			"msPerStep": 407.2
		},
		{
			"step": 762,
			"trainLoss": .8402,
			"valLoss": null,
			"gradNorm": 4.4381,
			"learningRate": 426e-6,
			"tokensSeen": 36576,
			"msPerStep": 340.5
		},
		{
			"step": 768,
			"trainLoss": 1.3987,
			"valLoss": null,
			"gradNorm": 5.1953,
			"learningRate": 41e-5,
			"tokensSeen": 36864,
			"msPerStep": 343.6
		},
		{
			"step": 774,
			"trainLoss": 1.5578,
			"valLoss": null,
			"gradNorm": 4.7532,
			"learningRate": 393e-6,
			"tokensSeen": 37152,
			"msPerStep": 348.1
		},
		{
			"step": 780,
			"trainLoss": .8071,
			"valLoss": 2.4423,
			"gradNorm": 4.6952,
			"learningRate": 377e-6,
			"tokensSeen": 37440,
			"msPerStep": 363.9
		},
		{
			"step": 786,
			"trainLoss": .8152,
			"valLoss": null,
			"gradNorm": 4.152,
			"learningRate": 36e-5,
			"tokensSeen": 37728,
			"msPerStep": 365
		},
		{
			"step": 792,
			"trainLoss": 1.5677,
			"valLoss": null,
			"gradNorm": 5.8225,
			"learningRate": 344e-6,
			"tokensSeen": 38016,
			"msPerStep": 346.2
		},
		{
			"step": 798,
			"trainLoss": 1.4477,
			"valLoss": null,
			"gradNorm": 5.1221,
			"learningRate": 328e-6,
			"tokensSeen": 38304,
			"msPerStep": 376.2
		},
		{
			"step": 804,
			"trainLoss": 1.8198,
			"valLoss": null,
			"gradNorm": 5.3748,
			"learningRate": 313e-6,
			"tokensSeen": 38592,
			"msPerStep": 352.2
		},
		{
			"step": 810,
			"trainLoss": 1.7887,
			"valLoss": null,
			"gradNorm": 5.3075,
			"learningRate": 297e-6,
			"tokensSeen": 38880,
			"msPerStep": 370.5
		},
		{
			"step": 816,
			"trainLoss": 1.3837,
			"valLoss": null,
			"gradNorm": 5.5683,
			"learningRate": 282e-6,
			"tokensSeen": 39168,
			"msPerStep": 371.3
		},
		{
			"step": 822,
			"trainLoss": 1.2091,
			"valLoss": null,
			"gradNorm": 4.1189,
			"learningRate": 267e-6,
			"tokensSeen": 39456,
			"msPerStep": 334.4
		},
		{
			"step": 828,
			"trainLoss": 1.402,
			"valLoss": null,
			"gradNorm": 5.673,
			"learningRate": 253e-6,
			"tokensSeen": 39744,
			"msPerStep": 335.1
		},
		{
			"step": 834,
			"trainLoss": .9203,
			"valLoss": null,
			"gradNorm": 3.6732,
			"learningRate": 239e-6,
			"tokensSeen": 40032,
			"msPerStep": 337.2
		},
		{
			"step": 840,
			"trainLoss": 1.3239,
			"valLoss": 2.5616,
			"gradNorm": 4.7354,
			"learningRate": 225e-6,
			"tokensSeen": 40320,
			"msPerStep": 353.8
		},
		{
			"step": 846,
			"trainLoss": 1.7798,
			"valLoss": null,
			"gradNorm": 5.4812,
			"learningRate": 212e-6,
			"tokensSeen": 40608,
			"msPerStep": 377.3
		},
		{
			"step": 852,
			"trainLoss": 1.295,
			"valLoss": null,
			"gradNorm": 5.6194,
			"learningRate": 2e-4,
			"tokensSeen": 40896,
			"msPerStep": 362
		},
		{
			"step": 858,
			"trainLoss": .6321,
			"valLoss": null,
			"gradNorm": 4.5134,
			"learningRate": 187e-6,
			"tokensSeen": 41184,
			"msPerStep": 405
		},
		{
			"step": 864,
			"trainLoss": 1.6097,
			"valLoss": null,
			"gradNorm": 5.5101,
			"learningRate": 176e-6,
			"tokensSeen": 41472,
			"msPerStep": 313.5
		},
		{
			"step": 870,
			"trainLoss": 1.1348,
			"valLoss": null,
			"gradNorm": 5.1961,
			"learningRate": 165e-6,
			"tokensSeen": 41760,
			"msPerStep": 332.2
		},
		{
			"step": 876,
			"trainLoss": 1.6371,
			"valLoss": null,
			"gradNorm": 5.9205,
			"learningRate": 154e-6,
			"tokensSeen": 42048,
			"msPerStep": 335.9
		},
		{
			"step": 882,
			"trainLoss": 1.1972,
			"valLoss": null,
			"gradNorm": 5.4379,
			"learningRate": 145e-6,
			"tokensSeen": 42336,
			"msPerStep": 368.8
		},
		{
			"step": 888,
			"trainLoss": .7774,
			"valLoss": null,
			"gradNorm": 4.3146,
			"learningRate": 135e-6,
			"tokensSeen": 42624,
			"msPerStep": 341.7
		},
		{
			"step": 894,
			"trainLoss": .4397,
			"valLoss": null,
			"gradNorm": 3.4365,
			"learningRate": 127e-6,
			"tokensSeen": 42912,
			"msPerStep": 323.6
		},
		{
			"step": 900,
			"trainLoss": .8207,
			"valLoss": 2.512,
			"gradNorm": 3.372,
			"learningRate": 119e-6,
			"tokensSeen": 43200,
			"msPerStep": 379.1
		},
		{
			"step": 906,
			"trainLoss": .9088,
			"valLoss": null,
			"gradNorm": 4.2491,
			"learningRate": 112e-6,
			"tokensSeen": 43488,
			"msPerStep": 366
		},
		{
			"step": 912,
			"trainLoss": 1.418,
			"valLoss": null,
			"gradNorm": 6.092,
			"learningRate": 105e-6,
			"tokensSeen": 43776,
			"msPerStep": 366.9
		},
		{
			"step": 918,
			"trainLoss": 1.4007,
			"valLoss": null,
			"gradNorm": 5.7273,
			"learningRate": 1e-4,
			"tokensSeen": 44064,
			"msPerStep": 407.6
		},
		{
			"step": 924,
			"trainLoss": .3532,
			"valLoss": null,
			"gradNorm": 2.6181,
			"learningRate": 95e-6,
			"tokensSeen": 44352,
			"msPerStep": 395.3
		},
		{
			"step": 930,
			"trainLoss": .728,
			"valLoss": null,
			"gradNorm": 3.9531,
			"learningRate": 9e-5,
			"tokensSeen": 44640,
			"msPerStep": 320.4
		},
		{
			"step": 936,
			"trainLoss": .7112,
			"valLoss": null,
			"gradNorm": 3.6578,
			"learningRate": 87e-6,
			"tokensSeen": 44928,
			"msPerStep": 385.4
		},
		{
			"step": 942,
			"trainLoss": 1.1337,
			"valLoss": null,
			"gradNorm": 5.9554,
			"learningRate": 84e-6,
			"tokensSeen": 45216,
			"msPerStep": 326.8
		},
		{
			"step": 948,
			"trainLoss": .9752,
			"valLoss": null,
			"gradNorm": 5.2114,
			"learningRate": 82e-6,
			"tokensSeen": 45504,
			"msPerStep": 372.8
		},
		{
			"step": 954,
			"trainLoss": .5359,
			"valLoss": null,
			"gradNorm": 3.8114,
			"learningRate": 81e-6,
			"tokensSeen": 45792,
			"msPerStep": 366.6
		},
		{
			"step": 960,
			"trainLoss": .6199,
			"valLoss": 2.5485,
			"gradNorm": 4.0217,
			"learningRate": 8e-5,
			"tokensSeen": 46080,
			"msPerStep": 342.6
		},
		{
			"step": 966,
			"trainLoss": 1.0868,
			"valLoss": null,
			"gradNorm": 4.9381,
			"learningRate": 3e-4,
			"tokensSeen": 46368,
			"msPerStep": 378.4
		},
		{
			"step": 972,
			"trainLoss": .7037,
			"valLoss": null,
			"gradNorm": 4.4348,
			"learningRate": 6e-4,
			"tokensSeen": 46656,
			"msPerStep": 349.7
		},
		{
			"step": 978,
			"trainLoss": 1.3838,
			"valLoss": null,
			"gradNorm": 7.596,
			"learningRate": 6e-4,
			"tokensSeen": 46944,
			"msPerStep": 361.3
		},
		{
			"step": 984,
			"trainLoss": .657,
			"valLoss": null,
			"gradNorm": 4.7308,
			"learningRate": 599e-6,
			"tokensSeen": 47232,
			"msPerStep": 328.1
		},
		{
			"step": 990,
			"trainLoss": 1.5679,
			"valLoss": null,
			"gradNorm": 5.8656,
			"learningRate": 598e-6,
			"tokensSeen": 47520,
			"msPerStep": 312.1
		},
		{
			"step": 996,
			"trainLoss": 1.6023,
			"valLoss": null,
			"gradNorm": 8.2087,
			"learningRate": 597e-6,
			"tokensSeen": 47808,
			"msPerStep": 344.7
		},
		{
			"step": 1002,
			"trainLoss": 1.5151,
			"valLoss": null,
			"gradNorm": 6.0349,
			"learningRate": 595e-6,
			"tokensSeen": 48096,
			"msPerStep": 421.6
		},
		{
			"step": 1008,
			"trainLoss": 1.5022,
			"valLoss": null,
			"gradNorm": 8.7893,
			"learningRate": 593e-6,
			"tokensSeen": 48384,
			"msPerStep": 382.4
		},
		{
			"step": 1014,
			"trainLoss": 1.0841,
			"valLoss": null,
			"gradNorm": 5.255,
			"learningRate": 59e-5,
			"tokensSeen": 48672,
			"msPerStep": 383
		},
		{
			"step": 1020,
			"trainLoss": 1.3913,
			"valLoss": 2.6227,
			"gradNorm": 9.0122,
			"learningRate": 587e-6,
			"tokensSeen": 48960,
			"msPerStep": 362.7
		},
		{
			"step": 1026,
			"trainLoss": 1.7537,
			"valLoss": null,
			"gradNorm": 6.9614,
			"learningRate": 583e-6,
			"tokensSeen": 49248,
			"msPerStep": 361.2
		},
		{
			"step": 1032,
			"trainLoss": 1.3507,
			"valLoss": null,
			"gradNorm": 6.1939,
			"learningRate": 579e-6,
			"tokensSeen": 49536,
			"msPerStep": 330
		},
		{
			"step": 1038,
			"trainLoss": .9136,
			"valLoss": null,
			"gradNorm": 6.5121,
			"learningRate": 575e-6,
			"tokensSeen": 49824,
			"msPerStep": 320.8
		},
		{
			"step": 1044,
			"trainLoss": 1.5083,
			"valLoss": null,
			"gradNorm": 7.5299,
			"learningRate": 57e-5,
			"tokensSeen": 50112,
			"msPerStep": 319.8
		},
		{
			"step": 1050,
			"trainLoss": .4896,
			"valLoss": null,
			"gradNorm": 6.2893,
			"learningRate": 565e-6,
			"tokensSeen": 50400,
			"msPerStep": 369.3
		},
		{
			"step": 1056,
			"trainLoss": 1.1804,
			"valLoss": null,
			"gradNorm": 5.6634,
			"learningRate": 559e-6,
			"tokensSeen": 50688,
			"msPerStep": 341.6
		},
		{
			"step": 1062,
			"trainLoss": .7475,
			"valLoss": null,
			"gradNorm": 7.4065,
			"learningRate": 553e-6,
			"tokensSeen": 50976,
			"msPerStep": 326.9
		},
		{
			"step": 1068,
			"trainLoss": .7261,
			"valLoss": null,
			"gradNorm": 6.1865,
			"learningRate": 547e-6,
			"tokensSeen": 51264,
			"msPerStep": 327.4
		},
		{
			"step": 1074,
			"trainLoss": .5318,
			"valLoss": null,
			"gradNorm": 5.8555,
			"learningRate": 54e-5,
			"tokensSeen": 51552,
			"msPerStep": 350.4
		},
		{
			"step": 1080,
			"trainLoss": .8623,
			"valLoss": 2.8877,
			"gradNorm": 8.8517,
			"learningRate": 533e-6,
			"tokensSeen": 51840,
			"msPerStep": 388.1
		},
		{
			"step": 1086,
			"trainLoss": 1.7795,
			"valLoss": null,
			"gradNorm": 9.548,
			"learningRate": 526e-6,
			"tokensSeen": 52128,
			"msPerStep": 329.5
		},
		{
			"step": 1092,
			"trainLoss": .8326,
			"valLoss": null,
			"gradNorm": 5.794,
			"learningRate": 518e-6,
			"tokensSeen": 52416,
			"msPerStep": 339.7
		},
		{
			"step": 1098,
			"trainLoss": 1.156,
			"valLoss": null,
			"gradNorm": 7.097,
			"learningRate": 51e-5,
			"tokensSeen": 52704,
			"msPerStep": 318.2
		},
		{
			"step": 1104,
			"trainLoss": .4344,
			"valLoss": null,
			"gradNorm": 5.5896,
			"learningRate": 502e-6,
			"tokensSeen": 52992,
			"msPerStep": 335.1
		},
		{
			"step": 1110,
			"trainLoss": 1.157,
			"valLoss": null,
			"gradNorm": 6.6143,
			"learningRate": 494e-6,
			"tokensSeen": 53280,
			"msPerStep": 400.2
		},
		{
			"step": 1116,
			"trainLoss": .5683,
			"valLoss": null,
			"gradNorm": 6.5269,
			"learningRate": 485e-6,
			"tokensSeen": 53568,
			"msPerStep": 362
		},
		{
			"step": 1122,
			"trainLoss": 1.2046,
			"valLoss": null,
			"gradNorm": 6.7133,
			"learningRate": 476e-6,
			"tokensSeen": 53856,
			"msPerStep": 342.4
		},
		{
			"step": 1128,
			"trainLoss": .4596,
			"valLoss": null,
			"gradNorm": 5.8052,
			"learningRate": 467e-6,
			"tokensSeen": 54144,
			"msPerStep": 356
		},
		{
			"step": 1134,
			"trainLoss": 1.3484,
			"valLoss": null,
			"gradNorm": 8.3442,
			"learningRate": 457e-6,
			"tokensSeen": 54432,
			"msPerStep": 360.1
		},
		{
			"step": 1140,
			"trainLoss": .4336,
			"valLoss": 2.7758,
			"gradNorm": 4.3283,
			"learningRate": 447e-6,
			"tokensSeen": 54720,
			"msPerStep": 349.8
		},
		{
			"step": 1146,
			"trainLoss": .408,
			"valLoss": null,
			"gradNorm": 4.5865,
			"learningRate": 437e-6,
			"tokensSeen": 55008,
			"msPerStep": 342.3
		},
		{
			"step": 1152,
			"trainLoss": 1.003,
			"valLoss": null,
			"gradNorm": 6.5148,
			"learningRate": 427e-6,
			"tokensSeen": 55296,
			"msPerStep": 397.5
		},
		{
			"step": 1158,
			"trainLoss": 1.0949,
			"valLoss": null,
			"gradNorm": 7.984,
			"learningRate": 417e-6,
			"tokensSeen": 55584,
			"msPerStep": 322.5
		},
		{
			"step": 1164,
			"trainLoss": .7239,
			"valLoss": null,
			"gradNorm": 10.0718,
			"learningRate": 407e-6,
			"tokensSeen": 55872,
			"msPerStep": 402.1
		},
		{
			"step": 1170,
			"trainLoss": .7295,
			"valLoss": null,
			"gradNorm": 7.9578,
			"learningRate": 396e-6,
			"tokensSeen": 56160,
			"msPerStep": 418
		},
		{
			"step": 1176,
			"trainLoss": .8956,
			"valLoss": null,
			"gradNorm": 9.6447,
			"learningRate": 386e-6,
			"tokensSeen": 56448,
			"msPerStep": 314.7
		},
		{
			"step": 1182,
			"trainLoss": .2689,
			"valLoss": null,
			"gradNorm": 3.0367,
			"learningRate": 375e-6,
			"tokensSeen": 56736,
			"msPerStep": 403.2
		},
		{
			"step": 1188,
			"trainLoss": .5953,
			"valLoss": null,
			"gradNorm": 7.8673,
			"learningRate": 364e-6,
			"tokensSeen": 57024,
			"msPerStep": 378.7
		},
		{
			"step": 1194,
			"trainLoss": .6382,
			"valLoss": null,
			"gradNorm": 7.628,
			"learningRate": 354e-6,
			"tokensSeen": 57312,
			"msPerStep": 361.6
		},
		{
			"step": 1200,
			"trainLoss": .3462,
			"valLoss": 2.9253,
			"gradNorm": 4.3697,
			"learningRate": 343e-6,
			"tokensSeen": 57600,
			"msPerStep": 329.3
		},
		{
			"step": 1206,
			"trainLoss": .2783,
			"valLoss": null,
			"gradNorm": 3.968,
			"learningRate": 332e-6,
			"tokensSeen": 57888,
			"msPerStep": 324
		},
		{
			"step": 1212,
			"trainLoss": .9375,
			"valLoss": null,
			"gradNorm": 10.7638,
			"learningRate": 321e-6,
			"tokensSeen": 58176,
			"msPerStep": 346.6
		},
		{
			"step": 1218,
			"trainLoss": .6094,
			"valLoss": null,
			"gradNorm": 8.1561,
			"learningRate": 31e-5,
			"tokensSeen": 58464,
			"msPerStep": 381.6
		},
		{
			"step": 1224,
			"trainLoss": 1.0385,
			"valLoss": null,
			"gradNorm": 9.5555,
			"learningRate": 299e-6,
			"tokensSeen": 58752,
			"msPerStep": 356
		},
		{
			"step": 1230,
			"trainLoss": .8235,
			"valLoss": null,
			"gradNorm": 7.5812,
			"learningRate": 288e-6,
			"tokensSeen": 59040,
			"msPerStep": 317
		},
		{
			"step": 1236,
			"trainLoss": .5608,
			"valLoss": null,
			"gradNorm": 6.9311,
			"learningRate": 278e-6,
			"tokensSeen": 59328,
			"msPerStep": 388.8
		},
		{
			"step": 1242,
			"trainLoss": .3721,
			"valLoss": null,
			"gradNorm": 4.2889,
			"learningRate": 267e-6,
			"tokensSeen": 59616,
			"msPerStep": 321.8
		},
		{
			"step": 1248,
			"trainLoss": .7074,
			"valLoss": null,
			"gradNorm": 8.6157,
			"learningRate": 257e-6,
			"tokensSeen": 59904,
			"msPerStep": 355.1
		},
		{
			"step": 1254,
			"trainLoss": .2313,
			"valLoss": null,
			"gradNorm": 3.5555,
			"learningRate": 246e-6,
			"tokensSeen": 60192,
			"msPerStep": 394.6
		},
		{
			"step": 1260,
			"trainLoss": .4729,
			"valLoss": 3.1778,
			"gradNorm": 7.5932,
			"learningRate": 236e-6,
			"tokensSeen": 60480,
			"msPerStep": 348.7
		},
		{
			"step": 1266,
			"trainLoss": .8161,
			"valLoss": null,
			"gradNorm": 7.3537,
			"learningRate": 226e-6,
			"tokensSeen": 60768,
			"msPerStep": 349
		},
		{
			"step": 1272,
			"trainLoss": .4178,
			"valLoss": null,
			"gradNorm": 6.5219,
			"learningRate": 216e-6,
			"tokensSeen": 61056,
			"msPerStep": 327.8
		},
		{
			"step": 1278,
			"trainLoss": .2478,
			"valLoss": null,
			"gradNorm": 4.6111,
			"learningRate": 206e-6,
			"tokensSeen": 61344,
			"msPerStep": 339.8
		},
		{
			"step": 1284,
			"trainLoss": .6495,
			"valLoss": null,
			"gradNorm": 7.1465,
			"learningRate": 197e-6,
			"tokensSeen": 61632,
			"msPerStep": 350.7
		},
		{
			"step": 1290,
			"trainLoss": .5528,
			"valLoss": null,
			"gradNorm": 9.6348,
			"learningRate": 187e-6,
			"tokensSeen": 61920,
			"msPerStep": 324
		},
		{
			"step": 1296,
			"trainLoss": .8948,
			"valLoss": null,
			"gradNorm": 8.4978,
			"learningRate": 178e-6,
			"tokensSeen": 62208,
			"msPerStep": 355.2
		},
		{
			"step": 1302,
			"trainLoss": .4463,
			"valLoss": null,
			"gradNorm": 6.7817,
			"learningRate": 169e-6,
			"tokensSeen": 62496,
			"msPerStep": 381.3
		},
		{
			"step": 1308,
			"trainLoss": .1939,
			"valLoss": null,
			"gradNorm": 2.6274,
			"learningRate": 161e-6,
			"tokensSeen": 62784,
			"msPerStep": 358
		},
		{
			"step": 1314,
			"trainLoss": .1326,
			"valLoss": null,
			"gradNorm": 2.4814,
			"learningRate": 152e-6,
			"tokensSeen": 63072,
			"msPerStep": 381.8
		},
		{
			"step": 1320,
			"trainLoss": .1888,
			"valLoss": 3.1236,
			"gradNorm": 2.9419,
			"learningRate": 144e-6,
			"tokensSeen": 63360,
			"msPerStep": 338.4
		},
		{
			"step": 1326,
			"trainLoss": .2158,
			"valLoss": null,
			"gradNorm": 2.2531,
			"learningRate": 137e-6,
			"tokensSeen": 63648,
			"msPerStep": 379.9
		},
		{
			"step": 1332,
			"trainLoss": .5376,
			"valLoss": null,
			"gradNorm": 7.9156,
			"learningRate": 129e-6,
			"tokensSeen": 63936,
			"msPerStep": 359.3
		},
		{
			"step": 1338,
			"trainLoss": .5231,
			"valLoss": null,
			"gradNorm": 6.9153,
			"learningRate": 122e-6,
			"tokensSeen": 64224,
			"msPerStep": 370.2
		},
		{
			"step": 1344,
			"trainLoss": .1323,
			"valLoss": null,
			"gradNorm": 1.6989,
			"learningRate": 115e-6,
			"tokensSeen": 64512,
			"msPerStep": 320.5
		},
		{
			"step": 1350,
			"trainLoss": .0926,
			"valLoss": null,
			"gradNorm": 1.3665,
			"learningRate": 109e-6,
			"tokensSeen": 64800,
			"msPerStep": 378
		},
		{
			"step": 1356,
			"trainLoss": .1147,
			"valLoss": null,
			"gradNorm": 2.0784,
			"learningRate": 103e-6,
			"tokensSeen": 65088,
			"msPerStep": 415.8
		},
		{
			"step": 1362,
			"trainLoss": .3447,
			"valLoss": null,
			"gradNorm": 7.1191,
			"learningRate": 97e-6,
			"tokensSeen": 65376,
			"msPerStep": 337.2
		},
		{
			"step": 1368,
			"trainLoss": .2732,
			"valLoss": null,
			"gradNorm": 4.1363,
			"learningRate": 92e-6,
			"tokensSeen": 65664,
			"msPerStep": 334
		},
		{
			"step": 1374,
			"trainLoss": .1624,
			"valLoss": null,
			"gradNorm": 1.7893,
			"learningRate": 87e-6,
			"tokensSeen": 65952,
			"msPerStep": 362.1
		},
		{
			"step": 1380,
			"trainLoss": .1626,
			"valLoss": 3.3363,
			"gradNorm": 5.5597,
			"learningRate": 82e-6,
			"tokensSeen": 66240,
			"msPerStep": 371.2
		},
		{
			"step": 1386,
			"trainLoss": .2572,
			"valLoss": null,
			"gradNorm": 4.4211,
			"learningRate": 78e-6,
			"tokensSeen": 66528,
			"msPerStep": 369.2
		},
		{
			"step": 1392,
			"trainLoss": .1385,
			"valLoss": null,
			"gradNorm": 3.1998,
			"learningRate": 74e-6,
			"tokensSeen": 66816,
			"msPerStep": 381.6
		},
		{
			"step": 1398,
			"trainLoss": .315,
			"valLoss": null,
			"gradNorm": 4.6069,
			"learningRate": 71e-6,
			"tokensSeen": 67104,
			"msPerStep": 347.5
		},
		{
			"step": 1404,
			"trainLoss": .1502,
			"valLoss": null,
			"gradNorm": 4.0547,
			"learningRate": 68e-6,
			"tokensSeen": 67392,
			"msPerStep": 364.2
		},
		{
			"step": 1410,
			"trainLoss": .3352,
			"valLoss": null,
			"gradNorm": 4.2955,
			"learningRate": 66e-6,
			"tokensSeen": 67680,
			"msPerStep": 378.8
		},
		{
			"step": 1416,
			"trainLoss": .1043,
			"valLoss": null,
			"gradNorm": 1.2919,
			"learningRate": 64e-6,
			"tokensSeen": 67968,
			"msPerStep": 352
		},
		{
			"step": 1422,
			"trainLoss": .1285,
			"valLoss": null,
			"gradNorm": 2.1366,
			"learningRate": 62e-6,
			"tokensSeen": 68256,
			"msPerStep": 370.3
		},
		{
			"step": 1428,
			"trainLoss": .0783,
			"valLoss": null,
			"gradNorm": 2.8456,
			"learningRate": 61e-6,
			"tokensSeen": 68544,
			"msPerStep": 350.1
		},
		{
			"step": 1434,
			"trainLoss": .2905,
			"valLoss": null,
			"gradNorm": 4.022,
			"learningRate": 6e-5,
			"tokensSeen": 68832,
			"msPerStep": 381.1
		},
		{
			"step": 1440,
			"trainLoss": .3887,
			"valLoss": 3.4015,
			"gradNorm": 5.072,
			"learningRate": 6e-5,
			"tokensSeen": 69120,
			"msPerStep": 326.8
		},
		{
			"step": 1446,
			"trainLoss": 4.3822,
			"valLoss": null,
			"gradNorm": 16.3426,
			"learningRate": 3e-4,
			"tokensSeen": 69408,
			"msPerStep": 335.6
		},
		{
			"step": 1452,
			"trainLoss": 3.5958,
			"valLoss": null,
			"gradNorm": 14.893,
			"learningRate": 5e-4,
			"tokensSeen": 69696,
			"msPerStep": 362.9
		},
		{
			"step": 1458,
			"trainLoss": 3.3202,
			"valLoss": null,
			"gradNorm": 11.3506,
			"learningRate": 5e-4,
			"tokensSeen": 69984,
			"msPerStep": 451.9
		},
		{
			"step": 1464,
			"trainLoss": 2.6875,
			"valLoss": null,
			"gradNorm": 10.3549,
			"learningRate": 499e-6,
			"tokensSeen": 70272,
			"msPerStep": 345.3
		},
		{
			"step": 1470,
			"trainLoss": 2.3519,
			"valLoss": null,
			"gradNorm": 10.804,
			"learningRate": 498e-6,
			"tokensSeen": 70560,
			"msPerStep": 352.9
		},
		{
			"step": 1476,
			"trainLoss": 2.9434,
			"valLoss": null,
			"gradNorm": 6.9222,
			"learningRate": 496e-6,
			"tokensSeen": 70848,
			"msPerStep": 350.5
		},
		{
			"step": 1482,
			"trainLoss": 2.2502,
			"valLoss": null,
			"gradNorm": 5.1819,
			"learningRate": 494e-6,
			"tokensSeen": 71136,
			"msPerStep": 360.5
		},
		{
			"step": 1488,
			"trainLoss": 2.6226,
			"valLoss": null,
			"gradNorm": 5.5544,
			"learningRate": 491e-6,
			"tokensSeen": 71424,
			"msPerStep": 369
		},
		{
			"step": 1494,
			"trainLoss": 2.0051,
			"valLoss": null,
			"gradNorm": 6.0503,
			"learningRate": 488e-6,
			"tokensSeen": 71712,
			"msPerStep": 341.1
		},
		{
			"step": 1500,
			"trainLoss": 1.4842,
			"valLoss": 2.5082,
			"gradNorm": 6.0394,
			"learningRate": 484e-6,
			"tokensSeen": 72e3,
			"msPerStep": 385.9
		},
		{
			"step": 1506,
			"trainLoss": 2.2459,
			"valLoss": null,
			"gradNorm": 5.0229,
			"learningRate": 48e-5,
			"tokensSeen": 72288,
			"msPerStep": 343.1
		},
		{
			"step": 1512,
			"trainLoss": 1.7418,
			"valLoss": null,
			"gradNorm": 7.4454,
			"learningRate": 476e-6,
			"tokensSeen": 72576,
			"msPerStep": 323
		},
		{
			"step": 1518,
			"trainLoss": 2.1101,
			"valLoss": null,
			"gradNorm": 5.4523,
			"learningRate": 471e-6,
			"tokensSeen": 72864,
			"msPerStep": 418.6
		},
		{
			"step": 1524,
			"trainLoss": .8324,
			"valLoss": null,
			"gradNorm": 4.8648,
			"learningRate": 466e-6,
			"tokensSeen": 73152,
			"msPerStep": 322.9
		},
		{
			"step": 1530,
			"trainLoss": 1.6201,
			"valLoss": null,
			"gradNorm": 4.7057,
			"learningRate": 46e-5,
			"tokensSeen": 73440,
			"msPerStep": 358.6
		},
		{
			"step": 1536,
			"trainLoss": 2.6095,
			"valLoss": null,
			"gradNorm": 5.4475,
			"learningRate": 454e-6,
			"tokensSeen": 73728,
			"msPerStep": 359.8
		},
		{
			"step": 1542,
			"trainLoss": 2.5325,
			"valLoss": null,
			"gradNorm": 5.4944,
			"learningRate": 447e-6,
			"tokensSeen": 74016,
			"msPerStep": 366.1
		},
		{
			"step": 1548,
			"trainLoss": 2.0769,
			"valLoss": null,
			"gradNorm": 4.4104,
			"learningRate": 441e-6,
			"tokensSeen": 74304,
			"msPerStep": 332
		},
		{
			"step": 1554,
			"trainLoss": 1.4209,
			"valLoss": null,
			"gradNorm": 5.1031,
			"learningRate": 433e-6,
			"tokensSeen": 74592,
			"msPerStep": 414
		},
		{
			"step": 1560,
			"trainLoss": 2.6722,
			"valLoss": 2.3284,
			"gradNorm": 5.1879,
			"learningRate": 426e-6,
			"tokensSeen": 74880,
			"msPerStep": 350.7
		},
		{
			"step": 1566,
			"trainLoss": 1.8775,
			"valLoss": null,
			"gradNorm": 4.9291,
			"learningRate": 418e-6,
			"tokensSeen": 75168,
			"msPerStep": 391.8
		},
		{
			"step": 1572,
			"trainLoss": 2.1753,
			"valLoss": null,
			"gradNorm": 4.5097,
			"learningRate": 41e-5,
			"tokensSeen": 75456,
			"msPerStep": 356.5
		},
		{
			"step": 1578,
			"trainLoss": 2.6294,
			"valLoss": null,
			"gradNorm": 4.7912,
			"learningRate": 402e-6,
			"tokensSeen": 75744,
			"msPerStep": 361
		},
		{
			"step": 1584,
			"trainLoss": 1.8807,
			"valLoss": null,
			"gradNorm": 4.9908,
			"learningRate": 393e-6,
			"tokensSeen": 76032,
			"msPerStep": 338.4
		},
		{
			"step": 1590,
			"trainLoss": 2.5972,
			"valLoss": null,
			"gradNorm": 6.4289,
			"learningRate": 384e-6,
			"tokensSeen": 76320,
			"msPerStep": 344.1
		},
		{
			"step": 1596,
			"trainLoss": 1.7883,
			"valLoss": null,
			"gradNorm": 4.0635,
			"learningRate": 375e-6,
			"tokensSeen": 76608,
			"msPerStep": 338.4
		},
		{
			"step": 1602,
			"trainLoss": 2.3315,
			"valLoss": null,
			"gradNorm": 4.5905,
			"learningRate": 365e-6,
			"tokensSeen": 76896,
			"msPerStep": 403.1
		},
		{
			"step": 1608,
			"trainLoss": 2.0558,
			"valLoss": null,
			"gradNorm": 4.1348,
			"learningRate": 356e-6,
			"tokensSeen": 77184,
			"msPerStep": 346.9
		},
		{
			"step": 1614,
			"trainLoss": 1.8078,
			"valLoss": null,
			"gradNorm": 4.4107,
			"learningRate": 346e-6,
			"tokensSeen": 77472,
			"msPerStep": 318.4
		},
		{
			"step": 1620,
			"trainLoss": 1.5479,
			"valLoss": 2.1288,
			"gradNorm": 3.97,
			"learningRate": 336e-6,
			"tokensSeen": 77760,
			"msPerStep": 342.4
		},
		{
			"step": 1626,
			"trainLoss": 1.8517,
			"valLoss": null,
			"gradNorm": 3.9938,
			"learningRate": 326e-6,
			"tokensSeen": 78048,
			"msPerStep": 337.1
		},
		{
			"step": 1632,
			"trainLoss": 1.5872,
			"valLoss": null,
			"gradNorm": 4.2222,
			"learningRate": 316e-6,
			"tokensSeen": 78336,
			"msPerStep": 331
		},
		{
			"step": 1638,
			"trainLoss": 2.3794,
			"valLoss": null,
			"gradNorm": 5.5141,
			"learningRate": 306e-6,
			"tokensSeen": 78624,
			"msPerStep": 354.5
		},
		{
			"step": 1644,
			"trainLoss": 2.0951,
			"valLoss": null,
			"gradNorm": 4.778,
			"learningRate": 296e-6,
			"tokensSeen": 78912,
			"msPerStep": 377.2
		},
		{
			"step": 1650,
			"trainLoss": 2.3706,
			"valLoss": null,
			"gradNorm": 4.3879,
			"learningRate": 285e-6,
			"tokensSeen": 79200,
			"msPerStep": 335
		},
		{
			"step": 1656,
			"trainLoss": 1.1123,
			"valLoss": null,
			"gradNorm": 4.6641,
			"learningRate": 275e-6,
			"tokensSeen": 79488,
			"msPerStep": 365.1
		},
		{
			"step": 1662,
			"trainLoss": 1.5822,
			"valLoss": null,
			"gradNorm": 4.8178,
			"learningRate": 265e-6,
			"tokensSeen": 79776,
			"msPerStep": 408
		},
		{
			"step": 1668,
			"trainLoss": 1.9543,
			"valLoss": null,
			"gradNorm": 5.3383,
			"learningRate": 254e-6,
			"tokensSeen": 80064,
			"msPerStep": 393.2
		},
		{
			"step": 1674,
			"trainLoss": 2.0703,
			"valLoss": null,
			"gradNorm": 4.3697,
			"learningRate": 244e-6,
			"tokensSeen": 80352,
			"msPerStep": 340.3
		},
		{
			"step": 1680,
			"trainLoss": 2.297,
			"valLoss": 2.1421,
			"gradNorm": 4.507,
			"learningRate": 234e-6,
			"tokensSeen": 80640,
			"msPerStep": 439.9
		},
		{
			"step": 1686,
			"trainLoss": 1.6758,
			"valLoss": null,
			"gradNorm": 4.9061,
			"learningRate": 224e-6,
			"tokensSeen": 80928,
			"msPerStep": 360.9
		},
		{
			"step": 1692,
			"trainLoss": 2.0164,
			"valLoss": null,
			"gradNorm": 5.1759,
			"learningRate": 214e-6,
			"tokensSeen": 81216,
			"msPerStep": 339.7
		},
		{
			"step": 1698,
			"trainLoss": 1.6279,
			"valLoss": null,
			"gradNorm": 4.5713,
			"learningRate": 204e-6,
			"tokensSeen": 81504,
			"msPerStep": 346
		},
		{
			"step": 1704,
			"trainLoss": 2.0771,
			"valLoss": null,
			"gradNorm": 4.5957,
			"learningRate": 194e-6,
			"tokensSeen": 81792,
			"msPerStep": 314.5
		},
		{
			"step": 1710,
			"trainLoss": 2.6878,
			"valLoss": null,
			"gradNorm": 5.845,
			"learningRate": 185e-6,
			"tokensSeen": 82080,
			"msPerStep": 343
		},
		{
			"step": 1716,
			"trainLoss": 2.5359,
			"valLoss": null,
			"gradNorm": 5.767,
			"learningRate": 175e-6,
			"tokensSeen": 82368,
			"msPerStep": 364.2
		},
		{
			"step": 1722,
			"trainLoss": 2.3514,
			"valLoss": null,
			"gradNorm": 4.9921,
			"learningRate": 166e-6,
			"tokensSeen": 82656,
			"msPerStep": 378.4
		},
		{
			"step": 1728,
			"trainLoss": 1.7419,
			"valLoss": null,
			"gradNorm": 4.0515,
			"learningRate": 157e-6,
			"tokensSeen": 82944,
			"msPerStep": 362.1
		},
		{
			"step": 1734,
			"trainLoss": 2.2739,
			"valLoss": null,
			"gradNorm": 5.685,
			"learningRate": 148e-6,
			"tokensSeen": 83232,
			"msPerStep": 418.5
		},
		{
			"step": 1740,
			"trainLoss": 2.8693,
			"valLoss": 1.9335,
			"gradNorm": 6.8178,
			"learningRate": 14e-5,
			"tokensSeen": 83520,
			"msPerStep": 323.2
		},
		{
			"step": 1746,
			"trainLoss": 1.7652,
			"valLoss": null,
			"gradNorm": 5.5863,
			"learningRate": 132e-6,
			"tokensSeen": 83808,
			"msPerStep": 320.5
		},
		{
			"step": 1752,
			"trainLoss": 2.1641,
			"valLoss": null,
			"gradNorm": 4.9353,
			"learningRate": 124e-6,
			"tokensSeen": 84096,
			"msPerStep": 317.2
		},
		{
			"step": 1758,
			"trainLoss": 1.8587,
			"valLoss": null,
			"gradNorm": 4.627,
			"learningRate": 117e-6,
			"tokensSeen": 84384,
			"msPerStep": 352.7
		},
		{
			"step": 1764,
			"trainLoss": 2.1505,
			"valLoss": null,
			"gradNorm": 4.5802,
			"learningRate": 109e-6,
			"tokensSeen": 84672,
			"msPerStep": 326.5
		},
		{
			"step": 1770,
			"trainLoss": 2.1253,
			"valLoss": null,
			"gradNorm": 7.1903,
			"learningRate": 103e-6,
			"tokensSeen": 84960,
			"msPerStep": 389.4
		},
		{
			"step": 1776,
			"trainLoss": 1.255,
			"valLoss": null,
			"gradNorm": 3.796,
			"learningRate": 96e-6,
			"tokensSeen": 85248,
			"msPerStep": 314.3
		},
		{
			"step": 1782,
			"trainLoss": 1.2161,
			"valLoss": null,
			"gradNorm": 4.6896,
			"learningRate": 9e-5,
			"tokensSeen": 85536,
			"msPerStep": 358.2
		},
		{
			"step": 1788,
			"trainLoss": 2.0733,
			"valLoss": null,
			"gradNorm": 4.7488,
			"learningRate": 84e-6,
			"tokensSeen": 85824,
			"msPerStep": 316.9
		},
		{
			"step": 1794,
			"trainLoss": 1.7029,
			"valLoss": null,
			"gradNorm": 5.4838,
			"learningRate": 79e-6,
			"tokensSeen": 86112,
			"msPerStep": 320.8
		},
		{
			"step": 1800,
			"trainLoss": 2.1076,
			"valLoss": 1.9119,
			"gradNorm": 5.5558,
			"learningRate": 74e-6,
			"tokensSeen": 86400,
			"msPerStep": 352.1
		},
		{
			"step": 1806,
			"trainLoss": 1.7179,
			"valLoss": null,
			"gradNorm": 6.1334,
			"learningRate": 7e-5,
			"tokensSeen": 86688,
			"msPerStep": 395.3
		},
		{
			"step": 1812,
			"trainLoss": 1.6574,
			"valLoss": null,
			"gradNorm": 5.62,
			"learningRate": 66e-6,
			"tokensSeen": 86976,
			"msPerStep": 338.7
		},
		{
			"step": 1818,
			"trainLoss": 2.0797,
			"valLoss": null,
			"gradNorm": 5.0035,
			"learningRate": 62e-6,
			"tokensSeen": 87264,
			"msPerStep": 343
		},
		{
			"step": 1824,
			"trainLoss": 1.9985,
			"valLoss": null,
			"gradNorm": 4.7375,
			"learningRate": 59e-6,
			"tokensSeen": 87552,
			"msPerStep": 355.6
		},
		{
			"step": 1830,
			"trainLoss": 2.2668,
			"valLoss": null,
			"gradNorm": 5.2908,
			"learningRate": 56e-6,
			"tokensSeen": 87840,
			"msPerStep": 345.6
		},
		{
			"step": 1836,
			"trainLoss": 2.2196,
			"valLoss": null,
			"gradNorm": 6.479,
			"learningRate": 54e-6,
			"tokensSeen": 88128,
			"msPerStep": 366.3
		},
		{
			"step": 1842,
			"trainLoss": 2.063,
			"valLoss": null,
			"gradNorm": 5.8967,
			"learningRate": 52e-6,
			"tokensSeen": 88416,
			"msPerStep": 347.7
		},
		{
			"step": 1848,
			"trainLoss": 2.0351,
			"valLoss": null,
			"gradNorm": 5.8501,
			"learningRate": 51e-6,
			"tokensSeen": 88704,
			"msPerStep": 389.5
		},
		{
			"step": 1854,
			"trainLoss": 1.9218,
			"valLoss": null,
			"gradNorm": 7.4232,
			"learningRate": 5e-5,
			"tokensSeen": 88992,
			"msPerStep": 320
		},
		{
			"step": 1860,
			"trainLoss": 1.2738,
			"valLoss": 1.8655,
			"gradNorm": 4.726,
			"learningRate": 5e-5,
			"tokensSeen": 89280,
			"msPerStep": 370.1
		},
		{
			"step": 1866,
			"trainLoss": 2.0798,
			"valLoss": null,
			"gradNorm": 4.9314,
			"learningRate": 3e-4,
			"tokensSeen": 89568,
			"msPerStep": 400.6
		},
		{
			"step": 1872,
			"trainLoss": 1.4037,
			"valLoss": null,
			"gradNorm": 5.1913,
			"learningRate": 5e-4,
			"tokensSeen": 89856,
			"msPerStep": 387.3
		},
		{
			"step": 1878,
			"trainLoss": 1.8839,
			"valLoss": null,
			"gradNorm": 5.756,
			"learningRate": 5e-4,
			"tokensSeen": 90144,
			"msPerStep": 383.2
		},
		{
			"step": 1884,
			"trainLoss": 1.431,
			"valLoss": null,
			"gradNorm": 6.4185,
			"learningRate": 499e-6,
			"tokensSeen": 90432,
			"msPerStep": 327.5
		},
		{
			"step": 1890,
			"trainLoss": 1.4471,
			"valLoss": null,
			"gradNorm": 7.348,
			"learningRate": 498e-6,
			"tokensSeen": 90720,
			"msPerStep": 339.4
		},
		{
			"step": 1896,
			"trainLoss": 2.0957,
			"valLoss": null,
			"gradNorm": 6.8043,
			"learningRate": 497e-6,
			"tokensSeen": 91008,
			"msPerStep": 361.2
		},
		{
			"step": 1902,
			"trainLoss": 1.3035,
			"valLoss": null,
			"gradNorm": 5.0345,
			"learningRate": 495e-6,
			"tokensSeen": 91296,
			"msPerStep": 330.4
		},
		{
			"step": 1908,
			"trainLoss": 1.9497,
			"valLoss": null,
			"gradNorm": 6.5649,
			"learningRate": 493e-6,
			"tokensSeen": 91584,
			"msPerStep": 324.9
		},
		{
			"step": 1914,
			"trainLoss": 1.1359,
			"valLoss": null,
			"gradNorm": 5.5836,
			"learningRate": 491e-6,
			"tokensSeen": 91872,
			"msPerStep": 344.2
		},
		{
			"step": 1920,
			"trainLoss": 1.2117,
			"valLoss": 2.2468,
			"gradNorm": 6.6978,
			"learningRate": 488e-6,
			"tokensSeen": 92160,
			"msPerStep": 340.2
		},
		{
			"step": 1926,
			"trainLoss": 1.7278,
			"valLoss": null,
			"gradNorm": 6.0281,
			"learningRate": 485e-6,
			"tokensSeen": 92448,
			"msPerStep": 328.6
		},
		{
			"step": 1932,
			"trainLoss": .906,
			"valLoss": null,
			"gradNorm": 6.4179,
			"learningRate": 482e-6,
			"tokensSeen": 92736,
			"msPerStep": 335.4
		},
		{
			"step": 1938,
			"trainLoss": 1.4121,
			"valLoss": null,
			"gradNorm": 6.1841,
			"learningRate": 478e-6,
			"tokensSeen": 93024,
			"msPerStep": 322.5
		},
		{
			"step": 1944,
			"trainLoss": .6557,
			"valLoss": null,
			"gradNorm": 4.7783,
			"learningRate": 474e-6,
			"tokensSeen": 93312,
			"msPerStep": 378.2
		},
		{
			"step": 1950,
			"trainLoss": 1.0206,
			"valLoss": null,
			"gradNorm": 5.1897,
			"learningRate": 469e-6,
			"tokensSeen": 93600,
			"msPerStep": 372.2
		},
		{
			"step": 1956,
			"trainLoss": 2.3483,
			"valLoss": null,
			"gradNorm": 6.0223,
			"learningRate": 465e-6,
			"tokensSeen": 93888,
			"msPerStep": 329.3
		},
		{
			"step": 1962,
			"trainLoss": 1.818,
			"valLoss": null,
			"gradNorm": 5.8842,
			"learningRate": 46e-5,
			"tokensSeen": 94176,
			"msPerStep": 338.4
		},
		{
			"step": 1968,
			"trainLoss": 1.5494,
			"valLoss": null,
			"gradNorm": 5.3185,
			"learningRate": 454e-6,
			"tokensSeen": 94464,
			"msPerStep": 380.6
		},
		{
			"step": 1974,
			"trainLoss": 1.193,
			"valLoss": null,
			"gradNorm": 5.9833,
			"learningRate": 449e-6,
			"tokensSeen": 94752,
			"msPerStep": 367
		},
		{
			"step": 1980,
			"trainLoss": 2.351,
			"valLoss": 2.0852,
			"gradNorm": 6.7895,
			"learningRate": 443e-6,
			"tokensSeen": 95040,
			"msPerStep": 415.6
		},
		{
			"step": 1986,
			"trainLoss": 1.3095,
			"valLoss": null,
			"gradNorm": 6.0304,
			"learningRate": 437e-6,
			"tokensSeen": 95328,
			"msPerStep": 399.7
		},
		{
			"step": 1992,
			"trainLoss": 1.5481,
			"valLoss": null,
			"gradNorm": 5.5102,
			"learningRate": 43e-5,
			"tokensSeen": 95616,
			"msPerStep": 331.8
		},
		{
			"step": 1998,
			"trainLoss": 2.0858,
			"valLoss": null,
			"gradNorm": 5.9431,
			"learningRate": 424e-6,
			"tokensSeen": 95904,
			"msPerStep": 329.4
		},
		{
			"step": 2004,
			"trainLoss": .9889,
			"valLoss": null,
			"gradNorm": 6.0193,
			"learningRate": 417e-6,
			"tokensSeen": 96192,
			"msPerStep": 393.8
		},
		{
			"step": 2010,
			"trainLoss": 2.0679,
			"valLoss": null,
			"gradNorm": 8.47,
			"learningRate": 41e-5,
			"tokensSeen": 96480,
			"msPerStep": 373.7
		},
		{
			"step": 2016,
			"trainLoss": 1.2753,
			"valLoss": null,
			"gradNorm": 5.8479,
			"learningRate": 402e-6,
			"tokensSeen": 96768,
			"msPerStep": 369.4
		},
		{
			"step": 2022,
			"trainLoss": 2.2477,
			"valLoss": null,
			"gradNorm": 6.5532,
			"learningRate": 395e-6,
			"tokensSeen": 97056,
			"msPerStep": 374.7
		},
		{
			"step": 2028,
			"trainLoss": 1.6344,
			"valLoss": null,
			"gradNorm": 5.4672,
			"learningRate": 387e-6,
			"tokensSeen": 97344,
			"msPerStep": 324.3
		},
		{
			"step": 2034,
			"trainLoss": 1.6036,
			"valLoss": null,
			"gradNorm": 6.2561,
			"learningRate": 379e-6,
			"tokensSeen": 97632,
			"msPerStep": 369.4
		},
		{
			"step": 2040,
			"trainLoss": 1.2224,
			"valLoss": 1.8285,
			"gradNorm": 5.5358,
			"learningRate": 371e-6,
			"tokensSeen": 97920,
			"msPerStep": 334
		},
		{
			"step": 2046,
			"trainLoss": 1.471,
			"valLoss": null,
			"gradNorm": 5.5729,
			"learningRate": 363e-6,
			"tokensSeen": 98208,
			"msPerStep": 317.6
		},
		{
			"step": 2052,
			"trainLoss": 1.0561,
			"valLoss": null,
			"gradNorm": 5.4185,
			"learningRate": 354e-6,
			"tokensSeen": 98496,
			"msPerStep": 379.8
		},
		{
			"step": 2058,
			"trainLoss": 1.9987,
			"valLoss": null,
			"gradNorm": 7.0737,
			"learningRate": 346e-6,
			"tokensSeen": 98784,
			"msPerStep": 417.7
		},
		{
			"step": 2064,
			"trainLoss": 1.8842,
			"valLoss": null,
			"gradNorm": 6.4436,
			"learningRate": 337e-6,
			"tokensSeen": 99072,
			"msPerStep": 400.6
		},
		{
			"step": 2070,
			"trainLoss": 2.0909,
			"valLoss": null,
			"gradNorm": 6.5257,
			"learningRate": 329e-6,
			"tokensSeen": 99360,
			"msPerStep": 405.6
		},
		{
			"step": 2076,
			"trainLoss": .6954,
			"valLoss": null,
			"gradNorm": 5.8194,
			"learningRate": 32e-5,
			"tokensSeen": 99648,
			"msPerStep": 410
		},
		{
			"step": 2082,
			"trainLoss": 1.2676,
			"valLoss": null,
			"gradNorm": 6.9106,
			"learningRate": 311e-6,
			"tokensSeen": 99936,
			"msPerStep": 346.1
		},
		{
			"step": 2088,
			"trainLoss": 1.7853,
			"valLoss": null,
			"gradNorm": 6.1091,
			"learningRate": 302e-6,
			"tokensSeen": 100224,
			"msPerStep": 362.5
		},
		{
			"step": 2094,
			"trainLoss": 1.7784,
			"valLoss": null,
			"gradNorm": 5.6368,
			"learningRate": 293e-6,
			"tokensSeen": 100512,
			"msPerStep": 383.1
		},
		{
			"step": 2100,
			"trainLoss": 1.9216,
			"valLoss": 1.9232,
			"gradNorm": 6.2149,
			"learningRate": 284e-6,
			"tokensSeen": 100800,
			"msPerStep": 381.1
		},
		{
			"step": 2106,
			"trainLoss": 1.5721,
			"valLoss": null,
			"gradNorm": 6.723,
			"learningRate": 275e-6,
			"tokensSeen": 101088,
			"msPerStep": 392
		},
		{
			"step": 2112,
			"trainLoss": 1.4124,
			"valLoss": null,
			"gradNorm": 6.1149,
			"learningRate": 266e-6,
			"tokensSeen": 101376,
			"msPerStep": 343.2
		},
		{
			"step": 2118,
			"trainLoss": 1.1398,
			"valLoss": null,
			"gradNorm": 4.8443,
			"learningRate": 257e-6,
			"tokensSeen": 101664,
			"msPerStep": 335.8
		},
		{
			"step": 2124,
			"trainLoss": 1.7382,
			"valLoss": null,
			"gradNorm": 5.0826,
			"learningRate": 248e-6,
			"tokensSeen": 101952,
			"msPerStep": 356.8
		},
		{
			"step": 2130,
			"trainLoss": 2.3043,
			"valLoss": null,
			"gradNorm": 7.4345,
			"learningRate": 239e-6,
			"tokensSeen": 102240,
			"msPerStep": 387.4
		},
		{
			"step": 2136,
			"trainLoss": 2.0787,
			"valLoss": null,
			"gradNorm": 7.5611,
			"learningRate": 23e-5,
			"tokensSeen": 102528,
			"msPerStep": 350
		},
		{
			"step": 2142,
			"trainLoss": 1.7569,
			"valLoss": null,
			"gradNorm": 5.4619,
			"learningRate": 221e-6,
			"tokensSeen": 102816,
			"msPerStep": 421.7
		},
		{
			"step": 2148,
			"trainLoss": 1.406,
			"valLoss": null,
			"gradNorm": 4.9282,
			"learningRate": 213e-6,
			"tokensSeen": 103104,
			"msPerStep": 352.7
		},
		{
			"step": 2154,
			"trainLoss": 1.9021,
			"valLoss": null,
			"gradNorm": 6.9464,
			"learningRate": 204e-6,
			"tokensSeen": 103392,
			"msPerStep": 377.4
		},
		{
			"step": 2160,
			"trainLoss": 2.6225,
			"valLoss": 1.6618,
			"gradNorm": 7.2764,
			"learningRate": 196e-6,
			"tokensSeen": 103680,
			"msPerStep": 358
		},
		{
			"step": 2166,
			"trainLoss": 1.2809,
			"valLoss": null,
			"gradNorm": 6.3495,
			"learningRate": 187e-6,
			"tokensSeen": 103968,
			"msPerStep": 329.4
		},
		{
			"step": 2172,
			"trainLoss": 1.783,
			"valLoss": null,
			"gradNorm": 5.6261,
			"learningRate": 179e-6,
			"tokensSeen": 104256,
			"msPerStep": 337.9
		},
		{
			"step": 2178,
			"trainLoss": 1.3903,
			"valLoss": null,
			"gradNorm": 5.6611,
			"learningRate": 171e-6,
			"tokensSeen": 104544,
			"msPerStep": 331.1
		},
		{
			"step": 2184,
			"trainLoss": 1.7638,
			"valLoss": null,
			"gradNorm": 6.42,
			"learningRate": 163e-6,
			"tokensSeen": 104832,
			"msPerStep": 371
		},
		{
			"step": 2190,
			"trainLoss": 1.8193,
			"valLoss": null,
			"gradNorm": 8.5788,
			"learningRate": 155e-6,
			"tokensSeen": 105120,
			"msPerStep": 337.7
		},
		{
			"step": 2196,
			"trainLoss": .7499,
			"valLoss": null,
			"gradNorm": 3.3318,
			"learningRate": 148e-6,
			"tokensSeen": 105408,
			"msPerStep": 358.1
		},
		{
			"step": 2202,
			"trainLoss": 1.0216,
			"valLoss": null,
			"gradNorm": 5.5417,
			"learningRate": 14e-5,
			"tokensSeen": 105696,
			"msPerStep": 362.1
		},
		{
			"step": 2208,
			"trainLoss": 1.9855,
			"valLoss": null,
			"gradNorm": 6.4207,
			"learningRate": 133e-6,
			"tokensSeen": 105984,
			"msPerStep": 342.7
		},
		{
			"step": 2214,
			"trainLoss": 1.4704,
			"valLoss": null,
			"gradNorm": 6.7005,
			"learningRate": 126e-6,
			"tokensSeen": 106272,
			"msPerStep": 325.4
		},
		{
			"step": 2220,
			"trainLoss": 1.9787,
			"valLoss": 1.5767,
			"gradNorm": 7.4851,
			"learningRate": 12e-5,
			"tokensSeen": 106560,
			"msPerStep": 319.1
		},
		{
			"step": 2226,
			"trainLoss": 1.3101,
			"valLoss": null,
			"gradNorm": 6.2655,
			"learningRate": 113e-6,
			"tokensSeen": 106848,
			"msPerStep": 374.6
		},
		{
			"step": 2232,
			"trainLoss": 1.2143,
			"valLoss": null,
			"gradNorm": 6.0425,
			"learningRate": 107e-6,
			"tokensSeen": 107136,
			"msPerStep": 372.6
		},
		{
			"step": 2238,
			"trainLoss": 1.5986,
			"valLoss": null,
			"gradNorm": 6.0955,
			"learningRate": 101e-6,
			"tokensSeen": 107424,
			"msPerStep": 355.7
		},
		{
			"step": 2244,
			"trainLoss": 1.7365,
			"valLoss": null,
			"gradNorm": 6.5589,
			"learningRate": 96e-6,
			"tokensSeen": 107712,
			"msPerStep": 403.3
		},
		{
			"step": 2250,
			"trainLoss": 2.2072,
			"valLoss": null,
			"gradNorm": 7.8385,
			"learningRate": 9e-5,
			"tokensSeen": 108e3,
			"msPerStep": 351.7
		},
		{
			"step": 2256,
			"trainLoss": 1.9013,
			"valLoss": null,
			"gradNorm": 7.822,
			"learningRate": 85e-6,
			"tokensSeen": 108288,
			"msPerStep": 335.5
		},
		{
			"step": 2262,
			"trainLoss": 1.832,
			"valLoss": null,
			"gradNorm": 6.1686,
			"learningRate": 81e-6,
			"tokensSeen": 108576,
			"msPerStep": 395.6
		},
		{
			"step": 2268,
			"trainLoss": 1.4606,
			"valLoss": null,
			"gradNorm": 7.7376,
			"learningRate": 76e-6,
			"tokensSeen": 108864,
			"msPerStep": 367.3
		},
		{
			"step": 2274,
			"trainLoss": 1.5884,
			"valLoss": null,
			"gradNorm": 8.7045,
			"learningRate": 72e-6,
			"tokensSeen": 109152,
			"msPerStep": 351.6
		},
		{
			"step": 2280,
			"trainLoss": .7818,
			"valLoss": 1.5446,
			"gradNorm": 4.5676,
			"learningRate": 68e-6,
			"tokensSeen": 109440,
			"msPerStep": 362.3
		},
		{
			"step": 2286,
			"trainLoss": 1.3763,
			"valLoss": null,
			"gradNorm": 5.6068,
			"learningRate": 65e-6,
			"tokensSeen": 109728,
			"msPerStep": 365.2
		},
		{
			"step": 2292,
			"trainLoss": 1.6081,
			"valLoss": null,
			"gradNorm": 7.5357,
			"learningRate": 62e-6,
			"tokensSeen": 110016,
			"msPerStep": 345.2
		},
		{
			"step": 2298,
			"trainLoss": 1.705,
			"valLoss": null,
			"gradNorm": 6.403,
			"learningRate": 59e-6,
			"tokensSeen": 110304,
			"msPerStep": 354.4
		},
		{
			"step": 2304,
			"trainLoss": 1.1359,
			"valLoss": null,
			"gradNorm": 6.6547,
			"learningRate": 57e-6,
			"tokensSeen": 110592,
			"msPerStep": 311.6
		},
		{
			"step": 2310,
			"trainLoss": 1.1624,
			"valLoss": null,
			"gradNorm": 6.5511,
			"learningRate": 55e-6,
			"tokensSeen": 110880,
			"msPerStep": 340.2
		},
		{
			"step": 2316,
			"trainLoss": 1.0267,
			"valLoss": null,
			"gradNorm": 5.0524,
			"learningRate": 53e-6,
			"tokensSeen": 111168,
			"msPerStep": 407.1
		},
		{
			"step": 2322,
			"trainLoss": 1.7983,
			"valLoss": null,
			"gradNorm": 6.7764,
			"learningRate": 52e-6,
			"tokensSeen": 111456,
			"msPerStep": 355.3
		},
		{
			"step": 2328,
			"trainLoss": 1.3625,
			"valLoss": null,
			"gradNorm": 7.7467,
			"learningRate": 51e-6,
			"tokensSeen": 111744,
			"msPerStep": 317.9
		},
		{
			"step": 2334,
			"trainLoss": 1.7402,
			"valLoss": null,
			"gradNorm": 6.5361,
			"learningRate": 5e-5,
			"tokensSeen": 112032,
			"msPerStep": 400.1
		},
		{
			"step": 2340,
			"trainLoss": 1.4646,
			"valLoss": 1.5393,
			"gradNorm": 6.3508,
			"learningRate": 5e-5,
			"tokensSeen": 112320,
			"msPerStep": 393
		}
	]
};
async function fetchPretrainedWeights(url) {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`Failed to load model weights (${res.status}) from ${url}`);
	const buffer = await res.arrayBuffer();
	return new Float32Array(buffer);
}
// node_modules/react/cjs/react-jsx-runtime.production.js
/**
* @license React
* react-jsx-runtime.production.js
*
* Copyright (c) Meta Platforms, Inc. and affiliates.
*
* This source code is licensed under the MIT license found in the
* LICENSE file in the root directory of this source tree.
*/
var require_react_jsx_runtime_production = /* @__PURE__ */ __commonJSMin(((exports) => {
	var REACT_ELEMENT_TYPE = Symbol.for("react.transitional.element");
	function jsxProd(type, config, maybeKey) {
		var key = null;
		void 0 !== maybeKey && (key = "" + maybeKey);
		void 0 !== config.key && (key = "" + config.key);
		if ("key" in config) {
			maybeKey = {};
			for (var propName in config) "key" !== propName && (maybeKey[propName] = config[propName]);
		} else maybeKey = config;
		config = maybeKey.ref;
		return {
			$$typeof: REACT_ELEMENT_TYPE,
			type,
			key,
			ref: void 0 !== config ? config : null,
			props: maybeKey
		};
	}
	exports.Fragment = Symbol.for("react.fragment");
	exports.jsx = jsxProd;
	exports.jsxs = jsxProd;
}));
// src/components/LossChart.tsx
var import_jsx_runtime = (/* @__PURE__ */ __commonJSMin(((exports, module) => {
	module.exports = require_react_jsx_runtime_production();
})))();
function LossChart({ history, maxSteps }) {
	const [hoverIdx, setHoverIdx] = import_react.useState(null);
	const [metricView, setMetricView] = import_react.useState("loss");
	const chart = import_react.useMemo(() => {
		const width = 760;
		const height = 250;
		const padL = 48;
		const padR = 16;
		const padT = 18;
		const padB = 34;
		const plotW = 696;
		const plotH = 198;
		if (history.length === 0) return {
			width,
			height,
			padL,
			padR,
			padT,
			padB,
			plotW,
			plotH,
			empty: true
		};
		const xMax = Math.max(maxSteps, history[history.length - 1].step, 10);
		const xScale = (step) => padL + step / xMax * plotW;
		let yMin = 0;
		let yMax = 1;
		if (metricView === "loss") {
			const vals = [];
			for (const h of history) {
				vals.push(h.trainLoss);
				if (h.valLoss !== null) vals.push(h.valLoss);
			}
			const rawMax = Math.max(...vals, .5);
			const rawMin = Math.min(...vals, 0);
			yMin = Math.max(0, Math.floor((rawMin - .1) * 4) / 4);
			yMax = Math.ceil((rawMax + .15) * 4) / 4;
			if (yMax <= yMin) yMax = yMin + 1;
		} else {
			const rawMax = Math.max(...history.map((h) => h.gradNorm), .5);
			yMin = 0;
			yMax = Math.ceil(rawMax * 1.15 * 10) / 10;
		}
		const yScale = (val) => 216 - (val - yMin) / (yMax - yMin) * plotH;
		const trainPath = history.map((h, idx) => `${idx === 0 ? "M" : "L"} ${xScale(h.step).toFixed(2)} ${yScale(metricView === "loss" ? h.trainLoss : h.gradNorm).toFixed(2)}`).join(" ");
		const valPoints = history.filter((h) => h.valLoss !== null);
		return {
			width,
			height,
			padL,
			padR,
			padT,
			padB,
			plotW,
			plotH,
			empty: false,
			xScale,
			yScale,
			trainPath,
			valPath: metricView === "loss" && valPoints.length > 0 ? valPoints.map((h, idx) => `${idx === 0 ? "M" : "L"} ${xScale(h.step).toFixed(2)} ${yScale(h.valLoss).toFixed(2)}`).join(" ") : "",
			areaPath: `${trainPath} L ${xScale(history[history.length - 1].step).toFixed(2)} ${216 .toFixed(2)} L ${xScale(history[0].step).toFixed(2)} ${216 .toFixed(2)} Z`,
			valPoints,
			yTicks: Array.from({ length: 5 }, (_, i) => yMin + (yMax - yMin) * i / 4),
			xTicks: Array.from({ length: 5 }, (_, i) => Math.round(xMax * i / 4))
		};
	}, [
		history,
		maxSteps,
		metricView
	]);
	const activePoint = hoverIdx !== null && history[hoverIdx] ? history[hoverIdx] : null;
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "border border-slate-200 rounded-lg bg-white p-5",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex flex-wrap items-center justify-between gap-3 mb-4",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
				className: "text-sm font-semibold text-slate-900",
				children: metricView === "loss" ? "Cross-Entropy Loss Curve" : "Global Gradient L2 Norm"
			}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "text-xs text-slate-500 mt-0.5",
				children: metricView === "loss" ? "Training batch loss (cobalt) and held-out validation loss (amber)" : "Raw pre-clip gradient norm per optimizer step"
			})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
				role: "tablist",
				"aria-label": "Chart metric selector",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					role: "tab",
					"aria-selected": metricView === "loss",
					onClick: () => setMetricView("loss"),
					className: `px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${metricView === "loss" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
					children: "Loss"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					role: "tab",
					"aria-selected": metricView === "grad",
					onClick: () => setMetricView("grad"),
					className: `px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${metricView === "grad" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
					children: "Grad Norm"
				})]
			})]
		}), chart.empty ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "h-[250px] flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-md bg-slate-50/60 text-center px-6",
			children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "text-sm font-medium text-slate-700",
				children: "No training steps recorded yet"
			}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "text-xs text-slate-500 mt-1 max-w-sm",
				children: "Press Start Training or run a single step to measure real forward cross-entropy loss and update the weights."
			})]
		}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "relative w-full",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
				viewBox: `0 0 ${chart.width} ${chart.height}`,
				className: "w-full h-auto block select-none",
				onMouseLeave: () => setHoverIdx(null),
				onMouseMove: (e) => {
					const rect = e.currentTarget.getBoundingClientRect();
					const relX = (e.clientX - rect.left) / rect.width * chart.width;
					let best = 0;
					let bestDist = 1e400;
					for (let i = 0; i < history.length; i += 1) {
						const dist = Math.abs(chart.xScale(history[i].step) - relX);
						if (dist < bestDist) {
							bestDist = dist;
							best = i;
						}
					}
					setHoverIdx(best);
				},
				role: "img",
				"aria-label": metricView === "loss" ? "Training and validation loss chart" : "Gradient norm chart",
				children: [
					chart.yTicks.map((tick) => {
						const y = chart.yScale(tick);
						return /* @__PURE__ */ import_jsx_runtime.jsxs("g", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("line", {
							x1: chart.padL,
							x2: chart.width - chart.padR,
							y1: y,
							y2: y,
							stroke: "#e2e8f0",
							strokeWidth: 1
						}), /* @__PURE__ */ import_jsx_runtime.jsx("text", {
							x: chart.padL - 8,
							y: y + 4,
							textAnchor: "end",
							className: "fill-slate-500 text-[10px] font-mono tabular-nums",
							children: tick.toFixed(2)
						})] }, tick);
					}),
					chart.xTicks.map((tick) => {
						const x = chart.xScale(tick);
						return /* @__PURE__ */ import_jsx_runtime.jsx("text", {
							x,
							y: chart.height - 10,
							textAnchor: "middle",
							className: "fill-slate-500 text-[10px] font-mono tabular-nums",
							children: tick
						}, tick);
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: chart.areaPath,
						fill: metricView === "loss" ? "rgba(37, 99, 235, 0.06)" : "rgba(15, 23, 42, 0.05)"
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: chart.trainPath,
						fill: "none",
						stroke: metricView === "loss" ? "#2563eb" : "#0f172a",
						strokeWidth: 2,
						strokeLinejoin: "round",
						strokeLinecap: "round"
					}),
					chart.valPath && /* @__PURE__ */ import_jsx_runtime.jsx("path", {
						d: chart.valPath,
						fill: "none",
						stroke: "#d97706",
						strokeWidth: 1.75,
						strokeDasharray: "4 3",
						strokeLinejoin: "round",
						strokeLinecap: "round"
					}),
					metricView === "loss" && chart.valPoints.map((pt) => /* @__PURE__ */ import_jsx_runtime.jsx("circle", {
						cx: chart.xScale(pt.step),
						cy: chart.yScale(pt.valLoss),
						r: 2.5,
						fill: "#d97706"
					}, pt.step)),
					activePoint && /* @__PURE__ */ import_jsx_runtime.jsxs("g", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("line", {
						x1: chart.xScale(activePoint.step),
						x2: chart.xScale(activePoint.step),
						y1: chart.padT,
						y2: chart.padT + chart.plotH,
						stroke: "#94a3b8",
						strokeWidth: 1,
						strokeDasharray: "2 2"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("circle", {
						cx: chart.xScale(activePoint.step),
						cy: chart.yScale(metricView === "loss" ? activePoint.trainLoss : activePoint.gradNorm),
						r: 4,
						fill: metricView === "loss" ? "#2563eb" : "#0f172a",
						stroke: "#ffffff",
						strokeWidth: 1.5
					})] })
				]
			}), activePoint && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-mono tabular-nums text-slate-600",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
						className: "font-semibold text-slate-900",
						children: ["Step ", activePoint.step]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Train ", activePoint.trainLoss.toFixed(4)] }),
					/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Val ", activePoint.valLoss !== null ? activePoint.valLoss.toFixed(4) : "—"] }),
					/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["Grad ", activePoint.gradNorm.toFixed(3)] }),
					/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: ["LR ", activePoint.learningRate.toExponential(2)] }),
					/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [activePoint.msPerStep.toFixed(1), " ms/step"] })
				]
			})]
		})]
	});
}
// src/components/TrainingView.tsx
function TrainingView({ modelConfig, trainingConfig, parameterCount, isTraining, step, tokensSeen, lastTrainLoss, lastValLoss, history, liveSample, weightStats, datasetName, onToggleTrain, onStepOnce, onRunBurst, onResetModel, onChangeTrainingConfig, onOpenPlayground, onOpenRepo, isLoadingWeights = false }) {
	const maxHist = Math.max(...weightStats.histogram, 1);
	const progressPct = Math.min(100, Math.round(step / Math.max(1, trainingConfig.maxSteps) * 100));
	const recentRows = [...history].reverse().slice(0, 8);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-end justify-between gap-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h1", {
					className: "text-2xl font-semibold tracking-tight text-slate-900",
					children: modelConfig.name
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
					className: "text-sm text-slate-500 mt-1",
					children: [
						modelConfig.nLayers,
						" layers · ",
						modelConfig.nHead,
						" heads · width ",
						modelConfig.nEmbd,
						" · ",
						modelConfig.activation.toUpperCase(),
						" · ",
						datasetName,
						isLoadingWeights ? " · Loading binary weights…" : ""
					]
				})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: onStepOnce,
							disabled: isTraining,
							className: "inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(StepForward, {
								className: "w-3.5 h-3.5",
								"aria-hidden": "true"
							}), "Step +1"]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: onRunBurst,
							disabled: isTraining,
							className: "inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(FastForward, {
								className: "w-3.5 h-3.5",
								"aria-hidden": "true"
							}), "Run +20"]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: onResetModel,
							className: "inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
								className: "w-3.5 h-3.5",
								"aria-hidden": "true"
							}), "Reset Weights"]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: onToggleTrain,
							className: `inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${isTraining ? "bg-slate-900 text-white hover:bg-slate-800" : "bg-blue-700 text-white hover:bg-blue-800"}`,
							children: isTraining ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(Pause, {
								className: "w-3.5 h-3.5",
								"aria-hidden": "true"
							}), "Pause Training"] }) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(Play, {
								className: "w-3.5 h-3.5",
								"aria-hidden": "true"
							}), step > 0 && step < trainingConfig.maxSteps ? "Resume Training" : "Start Training"] })
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200 bg-white",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "p-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Parameters"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1",
								children: parameterCount.toLocaleString()
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500 mt-1",
								children: "Pure TypeScript weights"
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "p-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Optimizer Step"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1",
								children: [
									step,
									" ",
									/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-sm font-normal text-slate-400",
										children: ["/ ", trainingConfig.maxSteps]
									})
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "mt-2 h-1.5 w-full bg-slate-100 rounded-full overflow-hidden",
								children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "h-full bg-blue-700 transition-[width] duration-150",
									style: { width: `${progressPct}%` }
								})
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "p-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Train Loss"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1",
								children: lastTrainLoss !== null ? lastTrainLoss.toFixed(4) : "—"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-xs text-slate-500 font-mono tabular-nums mt-1",
								children: [tokensSeen.toLocaleString(), " tokens seen"]
							})
						]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "p-4",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500",
								children: "Validation Loss"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1",
								children: lastValLoss !== null ? lastValLoss.toFixed(4) : "—"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-xs text-slate-500 mt-1",
								children: [
									trainingConfig.optimizer.toUpperCase(),
									" · ",
									trainingConfig.lrSchedule,
									" LR"
								]
							})
						]
					})
				]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 xl:grid-cols-12 gap-6 items-start",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "xl:col-span-8 space-y-6",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx(LossChart, {
						history,
						maxSteps: trainingConfig.maxSteps
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border border-slate-200 rounded-lg bg-white overflow-hidden",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "px-5 py-3.5 border-b border-slate-200 flex items-center justify-between",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "text-sm font-semibold text-slate-900",
								children: "Recent Optimizer Steps"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "text-xs text-slate-500 font-mono tabular-nums",
								children: [history.length, " total recorded"]
							})]
						}), recentRows.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "px-5 py-8 text-center text-xs text-slate-500",
							children: "Metrics will appear here once optimization begins."
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "overflow-x-auto",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
								className: "w-full text-left border-collapse",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
									className: "border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70",
									children: [
										/* @__PURE__ */ import_jsx_runtime.jsx("th", {
											className: "py-2.5 px-4 font-medium",
											children: "Step"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("th", {
											className: "py-2.5 px-4 font-medium text-right",
											children: "Train Loss"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("th", {
											className: "py-2.5 px-4 font-medium text-right",
											children: "Val Loss"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("th", {
											className: "py-2.5 px-4 font-medium text-right",
											children: "Grad Norm"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("th", {
											className: "py-2.5 px-4 font-medium text-right",
											children: "Learning Rate"
										}),
										/* @__PURE__ */ import_jsx_runtime.jsx("th", {
											className: "py-2.5 px-4 font-medium text-right",
											children: "ms/step"
										})
									]
								}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
									className: "divide-y divide-slate-100 text-xs font-mono tabular-nums text-slate-700",
									children: recentRows.map((row) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
										className: "hover:bg-slate-50/60 transition-colors",
										children: [
											/* @__PURE__ */ import_jsx_runtime.jsx("td", {
												className: "py-2 px-4 font-medium text-slate-900",
												children: row.step
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("td", {
												className: "py-2 px-4 text-right",
												children: row.trainLoss.toFixed(4)
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("td", {
												className: "py-2 px-4 text-right text-amber-700",
												children: row.valLoss !== null ? row.valLoss.toFixed(4) : "—"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("td", {
												className: "py-2 px-4 text-right",
												children: row.gradNorm.toFixed(3)
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("td", {
												className: "py-2 px-4 text-right",
												children: row.learningRate.toExponential(2)
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("td", {
												className: "py-2 px-4 text-right text-slate-500",
												children: row.msPerStep.toFixed(1)
											})
										]
									}, row.step))
								})]
							})
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "xl:col-span-4 space-y-6",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-white p-5 space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "text-sm font-semibold text-slate-900",
									children: "Run Parameters"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											htmlFor: "quick-lr",
											className: "text-slate-600",
											children: "Learning Rate"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono tabular-nums text-slate-900",
											children: trainingConfig.learningRate.toFixed(4)
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										id: "quick-lr",
										type: "range",
										min: 5e-4,
										max: .02,
										step: 5e-4,
										value: trainingConfig.learningRate,
										onChange: (e) => onChangeTrainingConfig({ learningRate: Number(e.target.value) }),
										className: "w-full accent-blue-700"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											htmlFor: "quick-batch",
											className: "text-slate-600",
											children: "Batch Size"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono tabular-nums text-slate-900",
											children: trainingConfig.batchSize
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										id: "quick-batch",
										type: "range",
										min: 1,
										max: 8,
										step: 1,
										value: trainingConfig.batchSize,
										onChange: (e) => onChangeTrainingConfig({ batchSize: Number(e.target.value) }),
										className: "w-full accent-blue-700"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											htmlFor: "quick-steps",
											className: "text-slate-600",
											children: "Target Steps"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono tabular-nums text-slate-900",
											children: trainingConfig.maxSteps
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										id: "quick-steps",
										type: "range",
										min: 40,
										max: Math.max(600, trainingConfig.maxSteps),
										step: 20,
										value: trainingConfig.maxSteps,
										onChange: (e) => onChangeTrainingConfig({ maxSteps: Number(e.target.value) }),
										className: "w-full accent-blue-700"
									})]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-white p-5",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2 mb-3",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "text-sm font-semibold text-slate-900",
									children: "Latest Sample Output"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: onOpenPlayground,
									className: "inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer",
									children: ["Playground", /* @__PURE__ */ import_jsx_runtime.jsx(ArrowRight, {
										className: "w-3 h-3",
										"aria-hidden": "true"
									})]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
								className: "p-3 bg-slate-50 border border-slate-200 rounded-md font-mono text-xs text-slate-800 whitespace-pre-wrap break-words min-h-[96px]",
								children: liveSample || "Start training to watch character predictions sharpen from random noise into structured text."
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-white p-5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "text-sm font-semibold text-slate-900",
									children: "Weight Distribution"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
									className: "text-xs text-slate-500 mt-0.5 font-mono tabular-nums",
									children: [
										"std ",
										weightStats.std.toFixed(4),
										" · mean |w| ",
										weightStats.meanAbs.toFixed(4)
									]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "mt-4 h-20 flex items-end gap-0.5",
									"aria-label": "Weight value histogram",
									children: weightStats.histogram.map((count, i) => /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "flex-1 bg-slate-800/80 rounded-t-[1px] transition-all duration-150",
										style: { height: `${Math.max(2, count / maxHist * 100)}%` },
										title: `Bin ${i + 1}: ${count} parameters`
									}, i))
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "mt-2 flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-400",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", { children: weightStats.min.toFixed(3) }), /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: weightStats.max.toFixed(3) })]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-slate-50/70 p-4 flex items-center justify-between gap-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs font-semibold text-slate-900",
								children: "Ready for Fold AI"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-500 mt-0.5",
								children: "Export alongside existing repo files"
							})] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: onOpenRepo,
								className: "px-3 py-1.5 text-xs font-medium text-slate-900 bg-white border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer",
								children: "Open Repo"
							})]
						})
					]
				})]
			})
		]
	});
}
// src/components/ArchitectureView.tsx
var EMBD_OPTIONS = [
	32,
	48,
	64,
	128,
	160
];
var HEAD_OPTIONS = [
	1,
	2,
	4,
	8
];
var LAYER_OPTIONS = [
	1,
	2,
	3,
	4,
	6
];
var BLOCK_OPTIONS = [
	16,
	24,
	32,
	48,
	64
];
var FFN_OPTIONS = [
	2,
	3,
	4
];
function ArchitectureView({ modelConfig, trainingConfig, targetFolder, onChangeTargetFolder, onChangeModelConfig, onChangeTrainingConfig, onRebuildModel }) {
	const breakdown = calculateParameterBreakdown(modelConfig);
	const validHeads = HEAD_OPTIONS.filter((h) => modelConfig.nEmbd % h === 0);
	const handleEmbdChange = (newEmbd) => {
		onChangeModelConfig({
			nEmbd: newEmbd,
			nHead: newEmbd % modelConfig.nHead === 0 ? modelConfig.nHead : Math.max(...HEAD_OPTIONS.filter((h) => newEmbd % h === 0))
		});
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "flex flex-wrap items-end justify-between gap-4",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h1", {
				className: "text-2xl font-semibold tracking-tight text-slate-900",
				children: "Architecture & Optimizer"
			}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "text-sm text-slate-500 mt-1",
				children: "Decoder-only causal transformer written in pure TypeScript with pre-layer normalization and analytical backpropagation."
			})] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
				type: "button",
				onClick: onRebuildModel,
				className: "px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer",
				children: "Apply & Reinitialize Weights"
			})]
		}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start",
			children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "lg:col-span-7 space-y-6",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border border-slate-200 rounded-lg bg-white p-5 space-y-5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "text-sm font-semibold text-slate-900",
							children: "Model Identity & Placement"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								htmlFor: "model-name",
								className: "block text-xs font-medium text-slate-700 mb-1.5",
								children: "Model Name"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								id: "model-name",
								type: "text",
								value: modelConfig.name,
								onChange: (e) => {
									const name = e.target.value;
									onChangeModelConfig({
										name,
										slug: slugifyModelName(name)
									});
								},
								className: "w-full px-3 py-2 text-sm border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
							})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								htmlFor: "repo-folder",
								className: "block text-xs font-medium text-slate-700 mb-1.5",
								children: "Target Folder in Repo"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
								id: "repo-folder",
								type: "text",
								value: targetFolder,
								onChange: (e) => onChangeTargetFolder(e.target.value),
								className: "w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600",
								placeholder: "models/fold-core"
							})] })]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border border-slate-200 rounded-lg bg-white p-5 space-y-5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "text-sm font-semibold text-slate-900",
							children: "Transformer Dimensions"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 gap-5",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-xs font-medium text-slate-700 mb-2",
									children: "Transformer Layers"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
									children: LAYER_OPTIONS.map((val) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => onChangeModelConfig({ nLayers: val }),
										className: `flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${modelConfig.nLayers === val ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
										children: val
									}, val))
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-xs font-medium text-slate-700 mb-2",
									children: "Embedding Width (d_model)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
									children: EMBD_OPTIONS.map((val) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => handleEmbdChange(val),
										className: `flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${modelConfig.nEmbd === val ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
										children: val
									}, val))
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "block text-xs font-medium text-slate-700 mb-2",
									children: [
										"Attention Heads (d_head = ",
										modelConfig.nEmbd / modelConfig.nHead,
										")"
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
									children: validHeads.map((val) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => onChangeModelConfig({ nHead: val }),
										className: `flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${modelConfig.nHead === val ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
										children: val
									}, val))
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-xs font-medium text-slate-700 mb-2",
									children: "Context Window (tokens)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
									children: BLOCK_OPTIONS.map((val) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => onChangeModelConfig({ blockSize: val }),
										className: `flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${modelConfig.blockSize === val ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
										children: val
									}, val))
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "block text-xs font-medium text-slate-700 mb-2",
									children: [
										"FFN Expansion (hidden = ",
										modelConfig.nEmbd * modelConfig.ffnMult,
										")"
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
									children: FFN_OPTIONS.map((val) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => onChangeModelConfig({ ffnMult: val }),
										className: `flex-1 py-1.5 text-xs font-mono font-medium rounded transition-colors cursor-pointer ${modelConfig.ffnMult === val ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
										children: [val, "×"]
									}, val))
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-xs font-medium text-slate-700 mb-2",
									children: "MLP Activation"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
									children: [
										"gelu",
										"relu",
										"tanh"
									].map((act) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => onChangeModelConfig({ activation: act }),
										className: `flex-1 py-1.5 text-xs font-mono uppercase font-medium rounded transition-colors cursor-pointer ${modelConfig.activation === act ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
										children: act
									}, act))
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									htmlFor: "model-seed",
									className: "block text-xs font-medium text-slate-700 mb-2",
									children: "Initialization Seed"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									id: "model-seed",
									type: "number",
									value: modelConfig.seed,
									onChange: (e) => onChangeModelConfig({ seed: Number(e.target.value) || 0 }),
									className: "w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
								})] })
							]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border border-slate-200 rounded-lg bg-white p-5 space-y-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "text-sm font-semibold text-slate-900",
							children: "Optimizer & Schedule"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-xs font-medium text-slate-700 mb-2",
									children: "Optimizer"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
									children: ["adamw", "sgd"].map((opt) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => onChangeTrainingConfig({ optimizer: opt }),
										className: `flex-1 py-1.5 text-xs font-mono uppercase font-medium rounded transition-colors cursor-pointer ${trainingConfig.optimizer === opt ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
										children: opt
									}, opt))
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "block text-xs font-medium text-slate-700 mb-2",
									children: "LR Schedule"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
									children: ["cosine", "constant"].map((sched) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => onChangeTrainingConfig({ lrSchedule: sched }),
										className: `flex-1 py-1.5 text-xs capitalize font-medium rounded transition-colors cursor-pointer ${trainingConfig.lrSchedule === sched ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
										children: sched
									}, sched))
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									htmlFor: "cfg-wd",
									className: "block text-xs font-medium text-slate-700 mb-1.5",
									children: "Weight Decay"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									id: "cfg-wd",
									type: "number",
									step: "0.005",
									min: "0",
									max: "0.5",
									value: trainingConfig.weightDecay,
									onChange: (e) => onChangeTrainingConfig({ weightDecay: Math.max(0, Number(e.target.value) || 0) }),
									className: "w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									htmlFor: "cfg-clip",
									className: "block text-xs font-medium text-slate-700 mb-1.5",
									children: "Gradient Clip (L2)"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									id: "cfg-clip",
									type: "number",
									step: "0.1",
									min: "0.1",
									max: "10",
									value: trainingConfig.gradClip,
									onChange: (e) => onChangeTrainingConfig({ gradClip: Math.max(.1, Number(e.target.value) || 1) }),
									className: "w-full px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-md"
								})] })
							]
						})]
					})
				]
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "lg:col-span-5 space-y-6",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "border border-slate-200 rounded-lg bg-white p-5",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "text-sm font-semibold text-slate-900 mb-3",
						children: "Forward Pass Topology"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("svg", {
						viewBox: "0 0 360 280",
						className: "w-full h-auto block",
						role: "img",
						"aria-label": "Transformer architecture flow diagram",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("defs", { children: /* @__PURE__ */ import_jsx_runtime.jsx("marker", {
								id: "arrow",
								markerWidth: "6",
								markerHeight: "6",
								refX: "5",
								refY: "3",
								orient: "auto",
								children: /* @__PURE__ */ import_jsx_runtime.jsx("path", {
									d: "M0,0 L6,3 L0,6 Z",
									fill: "#94a3b8"
								})
							}) }),
							/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
								x: "65",
								y: "10",
								width: "230",
								height: "36",
								rx: "6",
								fill: "#f8fafc",
								stroke: "#cbd5e1"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("text", {
								x: "180",
								y: "27",
								textAnchor: "middle",
								className: "fill-slate-900 text-[11px] font-semibold",
								children: "Token + Position Embeddings"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("text", {
								x: "180",
								y: "40",
								textAnchor: "middle",
								className: "fill-slate-500 text-[10px] font-mono",
								children: [
									"[",
									modelConfig.vocabSize,
									", ",
									modelConfig.nEmbd,
									"] + [",
									modelConfig.blockSize,
									", ",
									modelConfig.nEmbd,
									"]"
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("line", {
								x1: "180",
								y1: "46",
								x2: "180",
								y2: "66",
								stroke: "#94a3b8",
								strokeWidth: "1.25",
								markerEnd: "url(#arrow)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
								x: "40",
								y: "68",
								width: "280",
								height: "126",
								rx: "8",
								fill: "#ffffff",
								stroke: "#2563eb",
								strokeDasharray: "4 3"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("text", {
								x: "52",
								y: "84",
								className: "fill-blue-700 text-[10px] font-mono font-semibold",
								children: [
									"× ",
									modelConfig.nLayers,
									" Transformer ",
									modelConfig.nLayers === 1 ? "Block" : "Blocks"
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
								x: "65",
								y: "94",
								width: "230",
								height: "38",
								rx: "6",
								fill: "#eff6ff",
								stroke: "#bfdbfe"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("text", {
								x: "180",
								y: "111",
								textAnchor: "middle",
								className: "fill-slate-900 text-[11px] font-semibold",
								children: "Pre-Norm · Causal Self-Attention"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("text", {
								x: "180",
								y: "124",
								textAnchor: "middle",
								className: "fill-blue-800 text-[10px] font-mono",
								children: [
									modelConfig.nHead,
									" heads × d=",
									modelConfig.nEmbd / modelConfig.nHead,
									" · Residual"
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("line", {
								x1: "180",
								y1: "132",
								x2: "180",
								y2: "146",
								stroke: "#94a3b8",
								strokeWidth: "1.25",
								markerEnd: "url(#arrow)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
								x: "65",
								y: "148",
								width: "230",
								height: "36",
								rx: "6",
								fill: "#f8fafc",
								stroke: "#cbd5e1"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("text", {
								x: "180",
								y: "164",
								textAnchor: "middle",
								className: "fill-slate-900 text-[11px] font-semibold",
								children: [
									"Pre-Norm · Feed-Forward (",
									modelConfig.activation.toUpperCase(),
									")"
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("text", {
								x: "180",
								y: "177",
								textAnchor: "middle",
								className: "fill-slate-500 text-[10px] font-mono",
								children: [
									modelConfig.nEmbd,
									" → ",
									modelConfig.nEmbd * modelConfig.ffnMult,
									" → ",
									modelConfig.nEmbd,
									" · Residual"
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("line", {
								x1: "180",
								y1: "194",
								x2: "180",
								y2: "214",
								stroke: "#94a3b8",
								strokeWidth: "1.25",
								markerEnd: "url(#arrow)"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("rect", {
								x: "65",
								y: "216",
								width: "230",
								height: "38",
								rx: "6",
								fill: "#0f172a"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("text", {
								x: "180",
								y: "233",
								textAnchor: "middle",
								className: "fill-white text-[11px] font-semibold",
								children: "Final LayerNorm → LM Head"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("text", {
								x: "180",
								y: "246",
								textAnchor: "middle",
								className: "fill-slate-300 text-[10px] font-mono",
								children: [
									"[",
									modelConfig.nEmbd,
									", ",
									modelConfig.vocabSize,
									"] → Cross-Entropy Loss"
								]
							})
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "border border-slate-200 rounded-lg bg-white overflow-hidden",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "px-5 py-3.5 border-b border-slate-200 flex items-center justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "text-sm font-semibold text-slate-900",
							children: "Parameter Breakdown"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "text-xs font-mono font-semibold tabular-nums text-slate-900",
							children: [breakdown.total.toLocaleString(), " total"]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "overflow-x-auto",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
							className: "w-full text-left border-collapse",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", { children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", {
								className: "border-b border-slate-100 text-xs text-slate-500 bg-slate-50/70",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 px-4 font-medium",
										children: "Component"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 px-4 font-medium text-right",
										children: "Count"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 px-4 font-medium text-right",
										children: "Share"
									})
								]
							}) }), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
								className: "divide-y divide-slate-100 text-xs",
								children: breakdown.items.map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
									/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
										className: "py-2.5 px-4",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "font-medium text-slate-800",
											children: item.group
										}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
											className: "text-[11px] font-mono text-slate-400",
											children: item.shape
										})]
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-2.5 px-4 text-right font-mono tabular-nums text-slate-700",
										children: item.count.toLocaleString()
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
										className: "py-2.5 px-4 text-right font-mono tabular-nums text-slate-500",
										children: [item.percent.toFixed(1), "%"]
									})
								] }, item.group))
							})]
						})
					})]
				})]
			})]
		})]
	});
}
// src/components/DatasetView.tsx
function DatasetView({ activePresetId, corpus, tokenizer, trainCount, valCount, onSelectPreset, onChangeCorpus }) {
	const snapshot = tokenizer.snapshot(corpus);
	const previewText = corpus.slice(0, 72);
	const previewIds = tokenizer.encode(previewText);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h1", {
				className: "text-2xl font-semibold tracking-tight text-slate-900",
				children: "Dataset & Tokenizer"
			}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
				className: "text-sm text-slate-500 mt-1",
				children: "Edit the training text or switch presets. The character vocabulary and train/validation split rebuild deterministically."
			})] }),
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4",
				children: DATASET_PRESETS.map((preset) => {
					const active = activePresetId === preset.id;
					return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => onSelectPreset(preset.id),
						className: `text-left p-4 rounded-lg border transition-colors cursor-pointer ${active ? "border-blue-700 bg-blue-50/40" : "border-slate-200 bg-white hover:bg-slate-50"}`,
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-sm font-semibold text-slate-900",
									children: preset.name
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-xs text-slate-500",
									children: preset.domain
								})]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-600 mt-1.5 leading-relaxed",
								children: preset.description
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-[11px] font-mono tabular-nums text-slate-400 mt-2",
								children: [preset.text.length.toLocaleString(), " characters"]
							})
						]
					}, preset.id);
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-7 space-y-4",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border border-slate-200 rounded-lg bg-white p-5",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center justify-between gap-3 mb-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
								htmlFor: "corpus-editor",
								className: "text-sm font-semibold text-slate-900",
								children: "Training Corpus"
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
								className: "text-xs font-mono tabular-nums text-slate-500",
								children: [
									snapshot.totalChars.toLocaleString(),
									" chars · ",
									trainCount,
									" train / ",
									valCount,
									" val"
								]
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsx("textarea", {
							id: "corpus-editor",
							value: corpus,
							onChange: (e) => onChangeCorpus(e.target.value),
							rows: 13,
							spellCheck: false,
							className: "w-full p-3 text-xs font-mono leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 resize-y"
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "border border-slate-200 rounded-lg bg-white p-5",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
								className: "text-sm font-semibold text-slate-900 mb-1",
								children: "Tokenized Sequence Preview"
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "text-xs text-slate-500 mb-3",
								children: [
									"First ",
									previewIds.length,
									" characters mapped to vocabulary indices"
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex flex-wrap gap-1.5 font-mono text-xs",
								children: previewIds.map((id, idx) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "border border-slate-200 rounded bg-slate-50 px-1.5 py-1 text-center min-w-[28px]",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "text-slate-900 font-medium leading-none",
										children: formatTokenDisplay(previewText[idx])
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "text-[10px] text-slate-400 tabular-nums mt-1 leading-none",
										children: id
									})]
								}, idx))
							})
						]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-5 border border-slate-200 rounded-lg bg-white overflow-hidden",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "px-5 py-3.5 border-b border-slate-200 flex items-center justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "text-sm font-semibold text-slate-900",
							children: "Vocabulary Table"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
							className: "text-xs font-mono tabular-nums text-slate-500",
							children: [tokenizer.vocabSize, " tokens"]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "max-h-[470px] overflow-y-auto",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("table", {
							className: "w-full text-left border-collapse",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("thead", {
								className: "sticky top-0 bg-slate-50 border-b border-slate-100 text-xs text-slate-500",
								children: /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 px-4 font-medium",
										children: "ID"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 px-4 font-medium",
										children: "Char"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 px-4 font-medium text-right",
										children: "Count"
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("th", {
										className: "py-2 px-4 font-medium text-right",
										children: "Share"
									})
								] })
							}), /* @__PURE__ */ import_jsx_runtime.jsx("tbody", {
								className: "divide-y divide-slate-100 text-xs font-mono tabular-nums text-slate-700",
								children: snapshot.frequencies.map((item) => /* @__PURE__ */ import_jsx_runtime.jsxs("tr", { children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-1.5 px-4 text-slate-400",
										children: item.id
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-1.5 px-4 font-semibold text-slate-900",
										children: formatTokenDisplay(item.char)
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("td", {
										className: "py-1.5 px-4 text-right",
										children: item.count
									}),
									/* @__PURE__ */ import_jsx_runtime.jsxs("td", {
										className: "py-1.5 px-4 text-right text-slate-500",
										children: [(item.share * 100).toFixed(1), "%"]
									})
								] }, item.id))
							})]
						})
					})]
				})]
			})
		]
	});
}
// src/components/PlaygroundView.tsx
function PlaygroundView({ prompt, onChangePrompt, temperature, onChangeTemperature, topK, onChangeTopK, maxNewTokens, onChangeMaxNewTokens, generation, attention, step, onGenerate, onRefreshAttention }) {
	const [selectedStepIdx, setSelectedStepIdx] = import_react.useState(0);
	const [selectedLayer, setSelectedLayer] = import_react.useState(0);
	const [selectedHead, setSelectedHead] = import_react.useState(0);
	const [attentionInput, setAttentionInput] = import_react.useState(prompt);
	const safeStepIdx = generation && generation.steps.length > 0 ? Math.min(selectedStepIdx, generation.steps.length - 1) : 0;
	const activeStep = generation?.steps[safeStepIdx] ?? null;
	const layerCount = attention?.layers.length ?? 0;
	const safeLayer = Math.min(selectedLayer, Math.max(0, layerCount - 1));
	const headCount = attention?.layers[safeLayer]?.length ?? 0;
	const safeHead = Math.min(selectedHead, Math.max(0, headCount - 1));
	const matrix = attention?.layers[safeLayer]?.[safeHead] ?? [];
	const attnTokens = attention?.tokens ?? [];
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-end justify-between gap-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h1", {
					className: "text-2xl font-semibold tracking-tight text-slate-900",
					children: "Playground & Attention"
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
					className: "text-sm text-slate-500 mt-1",
					children: [
						"Sample completions from the current weights (step ",
						step,
						") and inspect per-head causal attention matrices."
					]
				})] }), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => {
						setSelectedStepIdx(0);
						onGenerate();
					},
					className: "px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer",
					children: "Generate Completion"
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-7 border border-slate-200 rounded-lg bg-white p-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "grid grid-cols-1 sm:grid-cols-3 gap-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											htmlFor: "pg-temp",
											className: "text-slate-600",
											children: "Temperature"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono tabular-nums text-slate-900",
											children: temperature.toFixed(2)
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										id: "pg-temp",
										type: "range",
										min: .1,
										max: 1.8,
										step: .05,
										value: temperature,
										onChange: (e) => onChangeTemperature(Number(e.target.value)),
										className: "w-full accent-blue-700"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											htmlFor: "pg-topk",
											className: "text-slate-600",
											children: "Top-K"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono tabular-nums text-slate-900",
											children: topK
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										id: "pg-topk",
										type: "range",
										min: 1,
										max: 20,
										step: 1,
										value: topK,
										onChange: (e) => onChangeTopK(Number(e.target.value)),
										className: "w-full accent-blue-700"
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1.5",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between text-xs",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
											htmlFor: "pg-tokens",
											className: "text-slate-600",
											children: "Max New Tokens"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
											className: "font-mono tabular-nums text-slate-900",
											children: maxNewTokens
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										id: "pg-tokens",
										type: "range",
										min: 16,
										max: 128,
										step: 8,
										value: maxNewTokens,
										onChange: (e) => onChangeMaxNewTokens(Number(e.target.value)),
										className: "w-full accent-blue-700"
									})]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
							htmlFor: "pg-prompt",
							className: "block text-xs font-medium text-slate-700 mb-1.5",
							children: "Prompt"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
							id: "pg-prompt",
							type: "text",
							value: prompt,
							onChange: (e) => onChangePrompt(e.target.value),
							onKeyDown: (e) => {
								if (e.key === "Enter") onGenerate();
							},
							className: "w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
						})] }),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs font-medium text-slate-700 mb-1.5",
							children: "Output (click a generated token to inspect its probabilities)"
						}), !generation ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "p-4 border border-dashed border-slate-200 rounded-md bg-slate-50 text-xs text-slate-500",
							children: "Run Generate Completion to sample characters from the trained model."
						}) : /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "p-3 bg-slate-50 border border-slate-200 rounded-md font-mono text-sm leading-relaxed",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-slate-500",
								children: generation.prompt
							}), generation.steps.map((s, idx) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => setSelectedStepIdx(idx),
								className: `rounded-[2px] transition-colors cursor-pointer ${idx === safeStepIdx ? "bg-blue-700 text-white px-0.5" : "text-slate-900 hover:bg-blue-100"}`,
								title: `Step ${idx + 1}: "${formatTokenDisplay(s.token)}" (${(s.probability * 100).toFixed(1)}%)`,
								children: s.token === "\n" ? "↵\n" : s.token
							}, idx))]
						})] })
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-5 border border-slate-200 rounded-lg bg-white p-5",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "text-sm font-semibold text-slate-900",
							children: "Next-Token Probabilities"
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-slate-500 mt-0.5 mb-4",
							children: activeStep ? `Position +${safeStepIdx + 1} · sampled "${formatTokenDisplay(activeStep.token)}" (${(activeStep.probability * 100).toFixed(1)}%)` : "Top-K softmax candidates will appear here after generation."
						}),
						!activeStep ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "py-10 text-center text-xs text-slate-400",
							children: "No generation step selected"
						}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "space-y-3",
							children: activeStep.candidates.map((cand) => {
								const isChosen = cand.tokenId === activeStep.tokenId;
								return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "space-y-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "flex items-center justify-between text-xs font-mono tabular-nums",
										children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: isChosen ? "font-semibold text-blue-700" : "text-slate-700",
											children: [
												formatTokenDisplay(cand.token),
												" ",
												/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "text-slate-400 font-normal",
													children: ["id:", cand.tokenId]
												})
											]
										}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
											className: "text-slate-700",
											children: [
												(cand.probability * 100).toFixed(1),
												"% · logit ",
												cand.logit.toFixed(2)
											]
										})]
									}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "h-2 bg-slate-100 rounded-full overflow-hidden",
										children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
											className: `h-full transition-[width] duration-150 ${isChosen ? "bg-blue-700" : "bg-slate-400"}`,
											style: { width: `${Math.max(1, cand.probability * 100)}%` }
										})
									})]
								}, cand.tokenId);
							})
						})
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "border border-slate-200 rounded-lg bg-white p-5 space-y-4",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-end justify-between gap-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
							className: "text-sm font-semibold text-slate-900",
							children: "Causal Self-Attention Heatmap"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
							className: "text-xs text-slate-500 mt-0.5",
							children: "Rows are query positions, columns are attended keys (upper triangle is causally masked to 0)."
						})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex flex-wrap items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
								type: "text",
								"aria-label": "Attention inspection text",
								value: attentionInput,
								onChange: (e) => setAttentionInput(e.target.value),
								className: "px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md w-56"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								onClick: () => onRefreshAttention(attentionInput),
								className: "px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer",
								children: "Inspect Text"
							})]
						})]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex flex-wrap items-center gap-4",
						children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-xs text-slate-600",
								children: "Layer"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
								children: Array.from({ length: layerCount }, (_, l) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setSelectedLayer(l),
									className: `px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${safeLayer === l ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
									children: ["L", l + 1]
								}, l))
							})]
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
								className: "text-xs text-slate-600",
								children: "Head"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
								children: Array.from({ length: headCount }, (_, h) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setSelectedHead(h),
									className: `px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${safeHead === h ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
									children: ["H", h + 1]
								}, h))
							})]
						})]
					}),
					matrix.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "py-10 text-center text-xs text-slate-400",
						children: "Click Inspect Text to compute live attention weights."
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "overflow-x-auto pb-2",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "inline-block min-w-max",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "flex items-end mb-1 pl-8",
								children: attnTokens.map((tok, j) => /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "w-6 text-center text-[10px] font-mono text-slate-500 truncate",
									title: `Key ${j}: "${formatTokenDisplay(tok)}"`,
									children: formatTokenDisplay(tok)
								}, j))
							}), matrix.map((row, i) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "w-8 pr-2 text-right text-[10px] font-mono text-slate-500 truncate",
									children: formatTokenDisplay(attnTokens[i])
								}), row.map((val, j) => {
									const isMasked = j > i;
									return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: `w-6 h-6 border border-white rounded-[2px] transition-colors ${isMasked ? "bg-slate-50" : ""}`,
										style: isMasked ? void 0 : { backgroundColor: `rgba(29, 78, 216, ${Math.max(.05, Math.min(1, val))})` },
										title: isMasked ? "Masked (future token)" : `Q "${formatTokenDisplay(attnTokens[i])}" → K "${formatTokenDisplay(attnTokens[j])}": ${val.toFixed(3)}`
									}, j);
								})]
							}, i))]
						})
					})
				]
			})
		]
	});
}
// src/lib/oauthOrigin.ts
function isTrustedOAuthOrigin(origin) {
	return origin === window.location.origin;
}
// src/components/RepositoryView.tsx
function RepositoryView({ targetFolder, onChangeTargetFolder, generatedFiles, modelName, parameterCount, step, onAuthChanged }) {
	const [auth, setAuth] = import_react.useState(null);
	const [authError, setAuthError] = import_react.useState(null);
	const [connecting, setConnecting] = import_react.useState(false);
	const [repos, setRepos] = import_react.useState([]);
	const [loadingRepos, setLoadingRepos] = import_react.useState(false);
	const [repoSearch, setRepoSearch] = import_react.useState("");
	const [manualSlug, setManualSlug] = import_react.useState("");
	const [selectedRepo, setSelectedRepo] = import_react.useState(null);
	const [treeEntries, setTreeEntries] = import_react.useState([]);
	const [treeLoading, setTreeLoading] = import_react.useState(false);
	const [treeError, setTreeError] = import_react.useState(null);
	const [previewExistingPath, setPreviewExistingPath] = import_react.useState(null);
	const [previewExistingContent, setPreviewExistingContent] = import_react.useState("");
	const [previewLoading, setPreviewLoading] = import_react.useState(false);
	const [selectedGenPath, setSelectedGenPath] = import_react.useState(generatedFiles[0]?.path ?? "");
	const [copiedPath, setCopiedPath] = import_react.useState(null);
	const [targetBranch, setTargetBranch] = import_react.useState("fold-new-model");
	const [commitMessage, setCommitMessage] = import_react.useState(`Add ${modelName} built from scratch in ${targetFolder}`);
	const [pushing, setPushing] = import_react.useState(false);
	const [pushResult, setPushResult] = import_react.useState(null);
	const [pushError, setPushError] = import_react.useState(null);
	const popupRef = import_react.useRef(null);
	const pollTimerRef = import_react.useRef(null);
	import_react.useEffect(() => {
		if (!generatedFiles.some((f) => f.path === selectedGenPath)) setSelectedGenPath(generatedFiles[0]?.path ?? "");
	}, [generatedFiles, selectedGenPath]);
	const stopPolling = () => {
		if (pollTimerRef.current !== null) {
			window.clearInterval(pollTimerRef.current);
			pollTimerRef.current = null;
		}
	};
	const loadRepos = import_react.useCallback(async () => {
		setLoadingRepos(true);
		try {
			const res = await fetch("/api/github/repos", { credentials: "include" });
			if (!res.ok) return;
			const data = await res.json();
			setRepos(data.repos || []);
		} finally {
			setLoadingRepos(false);
		}
	}, []);
	const refreshAuth = import_react.useCallback(async () => {
		try {
			const res = await fetch("/api/auth/status", { credentials: "include" });
			if (!res.ok) return;
			const data = await res.json();
			setAuth(data);
			onAuthChanged(data.connected, data.user?.login ?? null);
			if (data.connected) await loadRepos();
			else setRepos([]);
		} catch {
			setAuthError("Unable to check GitHub connection status.");
		}
	}, [loadRepos, onAuthChanged]);
	import_react.useEffect(() => {
		refreshAuth();
	}, [refreshAuth]);
	import_react.useEffect(() => {
		const handleMessage = (event) => {
			if (!isTrustedOAuthOrigin(event.origin)) return;
			if (!popupRef.current || event.source !== popupRef.current) return;
			if (event.data?.type === "OAUTH_AUTH_SUCCESS") {
				stopPolling();
				popupRef.current = null;
				setConnecting(false);
				setAuthError(null);
				refreshAuth();
			} else if (event.data?.type === "OAUTH_AUTH_ERROR") {
				stopPolling();
				popupRef.current = null;
				setConnecting(false);
				setAuthError(event.data.error || "GitHub authentication failed.");
			}
		};
		window.addEventListener("message", handleMessage);
		return () => {
			window.removeEventListener("message", handleMessage);
			stopPolling();
		};
	}, [refreshAuth]);
	const handleConnect = async () => {
		setAuthError(null);
		setConnecting(true);
		try {
			const res = await fetch("/api/auth/url", { credentials: "include" });
			const payload = await res.json();
			if (!res.ok || !payload.url) throw new Error(payload.error || "GitHub OAuth is not configured yet.");
			const popup = window.open(payload.url, "oauth_popup", "width=640,height=720");
			if (!popup) {
				setConnecting(false);
				setAuthError("Please allow popups for this site to connect GitHub.");
				return;
			}
			popupRef.current = popup;
			stopPolling();
			pollTimerRef.current = window.setInterval(async () => {
				if (!popup.closed) return;
				stopPolling();
				popupRef.current = null;
				setConnecting(false);
				await refreshAuth();
			}, 500);
		} catch (err) {
			setConnecting(false);
			setAuthError(err instanceof Error ? err.message : "Unable to start GitHub OAuth flow.");
		}
	};
	const handleDisconnect = async () => {
		setAuthError(null);
		if ((await fetch("/api/auth/logout", {
			method: "POST",
			credentials: "include"
		})).ok) {
			await refreshAuth();
			setPushResult(null);
		}
	};
	const loadRepoTree = async (owner, repo, ref) => {
		setTreeLoading(true);
		setTreeError(null);
		setPreviewExistingPath(null);
		setPreviewExistingContent("");
		setPushResult(null);
		setPushError(null);
		try {
			const q = new URLSearchParams({
				owner,
				repo
			});
			if (ref) q.set("ref", ref);
			const res = await fetch(`/api/github/tree?${q.toString()}`, { credentials: "include" });
			const data = await res.json();
			if (!res.ok || !data.repo) throw new Error(data.error || "Could not load repository tree.");
			setSelectedRepo(data.repo);
			setTreeEntries(data.entries || []);
			setTargetBranch("fold-new-model");
		} catch (err) {
			setTreeError(err instanceof Error ? err.message : "Failed to inspect repository.");
			setSelectedRepo(null);
			setTreeEntries([]);
		} finally {
			setTreeLoading(false);
		}
	};
	const handleLoadManualRepo = async () => {
		const parts = manualSlug.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "").replace(/^\/+|\/+$/g, "").split("/");
		if (parts.length !== 2 || !parts[0] || !parts[1]) {
			setTreeError("Enter a repository as owner/repo (for example: your-name/fold-ai).");
			return;
		}
		await loadRepoTree(parts[0], parts[1]);
	};
	const handlePreviewExistingFile = async (filePath) => {
		if (!selectedRepo) return;
		const [owner, repo] = selectedRepo.fullName.split("/");
		setPreviewExistingPath(filePath);
		setPreviewLoading(true);
		try {
			const q = new URLSearchParams({
				owner,
				repo,
				path: filePath,
				ref: selectedRepo.branch
			});
			const res = await fetch(`/api/github/file?${q.toString()}`, { credentials: "include" });
			const data = await res.json();
			if (!res.ok) throw new Error(data.error || "Unable to read file");
			setPreviewExistingContent(data.content ?? "");
		} catch (err) {
			setPreviewExistingContent(err instanceof Error ? err.message : "Failed to load file preview.");
		} finally {
			setPreviewLoading(false);
		}
	};
	const handlePush = async () => {
		if (!selectedRepo) return;
		const [owner, repo] = selectedRepo.fullName.split("/");
		setPushing(true);
		setPushError(null);
		setPushResult(null);
		try {
			const res = await fetch("/api/github/push", {
				method: "POST",
				credentials: "include",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					owner,
					repo,
					baseBranch: selectedRepo.defaultBranch,
					targetBranch: targetBranch.trim() || selectedRepo.defaultBranch,
					commitMessage: commitMessage.trim() || `Add ${modelName} built from scratch`,
					files: generatedFiles.map((f) => ({
						path: f.path,
						content: f.content
					}))
				})
			});
			const data = await res.json();
			if (!res.ok || !data.commitSha || !data.commitUrl) throw new Error(data.error || "Failed to push model files.");
			setPushResult({
				commitSha: data.commitSha,
				commitUrl: data.commitUrl,
				branch: data.branch || targetBranch,
				filesCommitted: data.filesCommitted || generatedFiles.length
			});
		} catch (err) {
			setPushError(err instanceof Error ? err.message : "Push failed.");
		} finally {
			setPushing(false);
		}
	};
	const handleCopyFile = async (file) => {
		try {
			await navigator.clipboard.writeText(file.content);
			setCopiedPath(file.path);
			window.setTimeout(() => setCopiedPath(null), 1500);
		} catch {}
	};
	const handleDownloadFile = (file) => {
		const filename = file.path.split("/").pop() || "file.txt";
		const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	};
	const filteredRepos = import_react.useMemo(() => {
		const q = repoSearch.trim().toLowerCase();
		if (!q) return repos;
		return repos.filter((r) => r.fullName.toLowerCase().includes(q) || r.description && r.description.toLowerCase().includes(q));
	}, [repos, repoSearch]);
	const activeGenFile = generatedFiles.find((f) => f.path === selectedGenPath) ?? generatedFiles[0];
	const displayCallbackUrl = typeof window !== "undefined" ? `${window.location.origin}/auth/callback` : auth?.callbackUrl || "/auth/callback";
	const topLevelExisting = treeEntries.filter((e) => !e.path.includes("/")).slice(0, 18);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "space-y-6",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-end justify-between gap-4",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h1", {
					className: "text-2xl font-semibold tracking-tight text-slate-900",
					children: "Repository & Export"
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-sm text-slate-500 mt-1",
					children: "Inspect your Fold AI repository and commit the new model into its own directory without modifying existing files."
				})] }), auth?.connected && auth.user ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex items-center gap-3",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 text-xs text-slate-700",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("img", {
							src: auth.user.avatarUrl,
							alt: `${auth.user.login} avatar`,
							referrerPolicy: "no-referrer",
							className: "w-6 h-6 rounded-full border border-slate-200"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "font-medium",
							children: auth.user.login
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: handleDisconnect,
						className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(LogOut, {
							className: "w-3.5 h-3.5",
							"aria-hidden": "true"
						}), "Disconnect"]
					})]
				}) : /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
					type: "button",
					onClick: handleConnect,
					disabled: connecting,
					className: "inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("svg", {
						className: "w-3.5 h-3.5 fill-current",
						viewBox: "0 0 16 16",
						"aria-hidden": "true",
						children: /* @__PURE__ */ import_jsx_runtime.jsx("path", { d: "M8 0C3.58 0 0 3.58 0 8a8 8 0 005.47 7.59c.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.5 7.5 0 014 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0016 8c0-4.42-3.58-8-8-8z" })
					}), connecting ? "Connecting…" : "Connect GitHub"]
				})]
			}),
			authError && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
				role: "alert",
				className: "p-3.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md",
				children: authError
			}),
			auth && !auth.configured && !auth.connected && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "border border-slate-200 rounded-lg bg-slate-50/80 p-5 space-y-3",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex items-start justify-between gap-4",
					children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "text-sm font-semibold text-slate-900",
						children: "GitHub OAuth Setup Required for Private Repos & Direct Push"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "text-xs text-slate-600 mt-1",
						children: [
							"Create a GitHub OAuth App, register the callback URL below, and set ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-slate-900",
								children: "GITHUB_CLIENT_ID"
							}),
							" and ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-slate-900",
								children: "GITHUB_CLIENT_SECRET"
							}),
							" in Settings → Secrets. You can still inspect any public repository or download the generated model files immediately."
						]
					})] })
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-2 text-xs font-mono",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
						className: "text-slate-500",
						children: "Callback URL:"
					}), /* @__PURE__ */ import_jsx_runtime.jsx("code", {
						className: "px-2 py-1 bg-white border border-slate-200 rounded text-slate-800",
						children: displayCallbackUrl
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsx("div", {
				className: "border border-slate-200 rounded-lg bg-white p-4 flex flex-wrap items-center justify-between gap-3",
				children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
						className: "text-sm font-semibold text-slate-900",
						children: "Offline Android APK Build Included"
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("p", {
						className: "text-xs text-slate-600 mt-0.5",
						children: [
							"Syncing to GitHub runs ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-slate-900",
								children: ".github/workflows/build-android-apk.yml"
							}),
							", bundling this web app and the pre-trained ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-slate-900",
								children: "Fold Core 1M"
							}),
							" binary weights (",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-slate-900",
								children: "models/fold-core-1m.bin"
							}),
							", ",
							parameterCount.toLocaleString(),
							" params) directly inside ",
							/* @__PURE__ */ import_jsx_runtime.jsx("code", {
								className: "font-mono text-slate-900",
								children: "Fold-AI-Studio-Offline.apk"
							}),
							" so it trains and chats 100% offline."
						]
					})]
				})
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "grid grid-cols-1 lg:grid-cols-12 gap-6 items-start",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-5 space-y-4",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-white p-4 space-y-3",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									htmlFor: "repo-manual-slug",
									className: "block text-xs font-semibold text-slate-900",
									children: "Inspect Repository by Name"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
										id: "repo-manual-slug",
										type: "text",
										value: manualSlug,
										onChange: (e) => setManualSlug(e.target.value),
										onKeyDown: (e) => {
											if (e.key === "Enter") handleLoadManualRepo();
										},
										placeholder: "owner/fold-ai",
										className: "flex-1 px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => void handleLoadManualRepo(),
										disabled: treeLoading,
										className: "px-3 py-1.5 text-xs font-medium text-slate-900 bg-slate-100 rounded-md hover:bg-slate-200 whitespace-nowrap shrink-0 cursor-pointer",
										children: treeLoading ? "Loading…" : "Load Tree"
									})]
								}),
								treeError && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
									className: "text-xs text-red-700",
									children: treeError
								})
							]
						}),
						auth?.connected && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-white overflow-hidden",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										className: "text-xs font-semibold text-slate-900",
										children: "Your GitHub Repositories"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => void loadRepos(),
										className: "p-1 text-slate-500 hover:text-slate-900 cursor-pointer",
										"aria-label": "Refresh repositories",
										children: /* @__PURE__ */ import_jsx_runtime.jsx(RefreshCw, { className: `w-3.5 h-3.5 ${loadingRepos ? "animate-spin" : ""}` })
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "p-3 border-b border-slate-100",
									children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "relative",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Search, {
											className: "w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											type: "text",
											value: repoSearch,
											onChange: (e) => setRepoSearch(e.target.value),
											placeholder: "Filter repositories…",
											className: "w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-md"
										})]
									})
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "max-h-64 overflow-y-auto divide-y divide-slate-100",
									children: filteredRepos.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "p-4 text-xs text-slate-500 text-center",
										children: "No repositories matched."
									}) : filteredRepos.map((repo) => {
										const active = selectedRepo?.fullName === repo.fullName;
										return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
											type: "button",
											onClick: () => void loadRepoTree(repo.owner, repo.name, repo.defaultBranch),
											className: `w-full text-left px-4 py-2.5 transition-colors cursor-pointer ${active ? "bg-blue-50/70" : "hover:bg-slate-50"}`,
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center justify-between gap-2",
												children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
													className: "text-xs font-mono font-medium text-slate-900 truncate",
													children: repo.fullName
												}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
													className: "text-[11px] text-slate-500 shrink-0",
													children: [repo.isFoldMatch ? "Fold match · " : "", repo.isPrivate ? "Private" : "Public"]
												})]
											}), repo.description && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
												className: "text-[11px] text-slate-500 truncate mt-0.5",
												children: repo.description
											})]
										}, repo.id);
									})
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-white p-4 space-y-3",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
									className: "text-xs font-semibold text-slate-900",
									children: "Placement Alongside Existing Files"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-[11px] font-mono text-slate-500",
									children: selectedRepo ? selectedRepo.branch : "root"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "space-y-1 font-mono text-xs",
								children: [
									topLevelExisting.length === 0 && !selectedRepo && /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-slate-400 py-2",
										children: "Load a repository above to preview existing files side-by-side."
									}),
									topLevelExisting.map((entry) => /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: entry.type !== "blob",
										onClick: () => entry.type === "blob" && void handlePreviewExistingFile(entry.path),
										className: `w-full flex items-center gap-2 px-2 py-1 rounded text-left transition-colors ${entry.type === "blob" ? "hover:bg-slate-50 cursor-pointer" : "cursor-default"} ${previewExistingPath === entry.path ? "bg-slate-100 text-slate-900 font-medium" : "text-slate-600"}`,
										children: [
											entry.type === "tree" ? /* @__PURE__ */ import_jsx_runtime.jsx(Folder, {
												className: "w-3.5 h-3.5 text-slate-400 shrink-0",
												"aria-hidden": "true"
											}) : /* @__PURE__ */ import_jsx_runtime.jsx(FileCodeCorner, {
												className: "w-3.5 h-3.5 text-slate-400 shrink-0",
												"aria-hidden": "true"
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "truncate",
												children: entry.path
											}),
											/* @__PURE__ */ import_jsx_runtime.jsx("span", {
												className: "ml-auto text-[10px] text-slate-400 shrink-0",
												children: "existing"
											})
										]
									}, entry.path)),
									(() => {
										const prefix = `${targetFolder.replace(/\/+$/, "")}/`;
										const modelFiles = generatedFiles.filter((f) => f.path.startsWith(prefix));
										const buildFiles = generatedFiles.filter((f) => !f.path.startsWith(prefix));
										return /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "pt-2 mt-2 border-t border-slate-100",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center gap-2 px-2 py-1 text-blue-700 font-medium",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx(FolderPlus, {
														className: "w-3.5 h-3.5 shrink-0",
														"aria-hidden": "true"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "truncate",
														children: [targetFolder, "/"]
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "ml-auto text-[10px] text-blue-600 shrink-0",
														children: [
															"new (",
															modelFiles.length,
															" files)"
														]
													})
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "pl-5 space-y-0.5 mt-1",
												children: modelFiles.map((file) => /* @__PURE__ */ import_jsx_runtime.jsx("div", {
													className: "text-[11px] text-slate-700 truncate",
													children: file.path.slice(prefix.length)
												}, file.path))
											})]
										}), buildFiles.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
											className: "pt-2 mt-2 border-t border-slate-100",
											children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
												className: "flex items-center gap-2 px-2 py-1 text-slate-800 font-medium",
												children: [
													/* @__PURE__ */ import_jsx_runtime.jsx(FileCodeCorner, {
														className: "w-3.5 h-3.5 text-blue-700 shrink-0",
														"aria-hidden": "true"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsx("span", {
														className: "truncate",
														children: "Added from Chat"
													}),
													/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
														className: "ml-auto text-[10px] text-blue-600 shrink-0",
														children: [buildFiles.length, " queued"]
													})
												]
											}), /* @__PURE__ */ import_jsx_runtime.jsx("div", {
												className: "pl-5 space-y-0.5 mt-1",
												children: buildFiles.map((file) => /* @__PURE__ */ import_jsx_runtime.jsx("div", {
													className: "text-[11px] text-slate-700 truncate",
													title: file.path,
													children: file.path
												}, file.path))
											})]
										})] });
									})()
								]
							})]
						})
					]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:col-span-7 space-y-6",
					children: [
						previewExistingPath && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-white overflow-hidden",
							children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "px-4 py-2.5 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", {
									className: "text-xs font-mono font-medium text-slate-900 truncate",
									children: [
										selectedRepo?.fullName,
										" / ",
										previewExistingPath
									]
								}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									onClick: () => setPreviewExistingPath(null),
									className: "text-xs text-slate-500 hover:text-slate-900 cursor-pointer",
									children: "Close"
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
								className: "p-4 text-[11px] font-mono text-slate-700 overflow-x-auto max-h-56 leading-relaxed",
								children: previewLoading ? "Loading file content…" : previewExistingContent
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-white p-5 space-y-4",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										className: "text-sm font-semibold text-slate-900",
										children: "Commit New Model to Repository"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
										className: "text-xs font-mono text-slate-500",
										children: ["Checkpoint step ", step]
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "grid grid-cols-1 sm:grid-cols-2 gap-4",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										htmlFor: "push-folder",
										className: "block text-xs font-medium text-slate-700 mb-1.5",
										children: "Destination Directory"
									}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
										id: "push-folder",
										type: "text",
										value: targetFolder,
										onChange: (e) => onChangeTargetFolder(e.target.value),
										className: "w-full px-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
									})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
										htmlFor: "push-branch",
										className: "block text-xs font-medium text-slate-700 mb-1.5",
										children: "Target Branch"
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
										className: "relative",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(GitBranch, {
											className: "w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2",
											"aria-hidden": "true"
										}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
											id: "push-branch",
											type: "text",
											value: targetBranch,
											onChange: (e) => setTargetBranch(e.target.value),
											className: "w-full pl-8 pr-3 py-1.5 text-xs font-mono border border-slate-200 rounded-md"
										})]
									})] })]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									htmlFor: "push-message",
									className: "block text-xs font-medium text-slate-700 mb-1.5",
									children: "Commit Message"
								}), /* @__PURE__ */ import_jsx_runtime.jsx("input", {
									id: "push-message",
									type: "text",
									value: commitMessage,
									onChange: (e) => setCommitMessage(e.target.value),
									className: "w-full px-3 py-1.5 text-xs border border-slate-200 rounded-md"
								})] }),
								/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex flex-wrap items-center justify-between gap-3 pt-1",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs text-slate-500",
										children: selectedRepo ? `Target: ${selectedRepo.fullName} (base: ${selectedRepo.defaultBranch})` : "Select a repository to enable direct GitHub commits."
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										disabled: !auth?.connected || !selectedRepo || pushing,
										onClick: () => void handlePush(),
										className: "inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Upload, {
											className: "w-3.5 h-3.5",
											"aria-hidden": "true"
										}), pushing ? "Pushing…" : "Push Model to GitHub"]
									})]
								}),
								pushError && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									role: "alert",
									className: "p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-md",
									children: pushError
								}),
								pushResult && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "p-3 text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-md flex flex-wrap items-center justify-between gap-2",
									children: [/* @__PURE__ */ import_jsx_runtime.jsxs("span", { children: [
										"Committed ",
										pushResult.filesCommitted,
										" files to branch ",
										/* @__PURE__ */ import_jsx_runtime.jsx("code", {
											className: "font-mono font-semibold",
											children: pushResult.branch
										}),
										" (",
										pushResult.commitSha.slice(0, 7),
										")."
									] }), /* @__PURE__ */ import_jsx_runtime.jsxs("a", {
										href: pushResult.commitUrl,
										target: "_blank",
										rel: "noreferrer",
										className: "inline-flex items-center gap-1 font-medium text-emerald-800 hover:underline",
										children: ["View Commit", /* @__PURE__ */ import_jsx_runtime.jsx(ExternalLink, {
											className: "w-3 h-3",
											"aria-hidden": "true"
										})]
									})]
								})
							]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "border border-slate-200 rounded-lg bg-white overflow-hidden",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "px-3 py-2.5 border-b border-slate-200 bg-slate-50/60 overflow-x-auto",
								children: /* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: "flex flex-nowrap items-center gap-1 min-w-max",
									role: "tablist",
									"aria-label": "Generated model files",
									children: generatedFiles.map((file) => {
										const short = file.path.split("/").pop() || file.path;
										const active = activeGenFile?.path === file.path;
										return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											role: "tab",
											"aria-selected": active,
											onClick: () => setSelectedGenPath(file.path),
											className: `px-2 py-1 text-[11px] font-mono rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 ${active ? "bg-white text-slate-900 border border-slate-200 font-medium shadow-2xs" : "text-slate-600 hover:text-slate-900 border border-transparent"}`,
											children: short
										}, file.path);
									})
								})
							}), activeGenFile && /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2",
								children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "min-w-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-xs font-mono font-medium text-slate-900 truncate",
										children: activeGenFile.path
									}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-[11px] text-slate-500",
										children: activeGenFile.description
									})]
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-2 shrink-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										onClick: () => void handleCopyFile(activeGenFile),
										className: "inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer",
										children: copiedPath === activeGenFile.path ? /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(Check, {
											className: "w-3 h-3 text-emerald-700",
											"aria-hidden": "true"
										}), "Copied"] }) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsx(Copy, {
											className: "w-3 h-3",
											"aria-hidden": "true"
										}), "Copy"] })
									}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
										type: "button",
										onClick: () => handleDownloadFile(activeGenFile),
										className: "inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer",
										children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, {
											className: "w-3 h-3",
											"aria-hidden": "true"
										}), "Download"]
									})]
								})]
							}), /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
								className: `p-4 text-[11px] font-mono text-slate-800 max-h-[380px] leading-relaxed bg-white ${activeGenFile.language === "markdown" ? "whitespace-pre-wrap break-words overflow-y-auto" : "overflow-auto"}`,
								children: activeGenFile.content.length > 24e3 ? `${activeGenFile.content.slice(0, 24e3)}\n\n… (preview truncated; full ${activeGenFile.content.length.toLocaleString()} bytes included in Download & GitHub Push)` : activeGenFile.content
							})] })]
						})
					]
				})]
			})
		]
	});
}
// src/components/RichMessage.tsx
function parseCodeFences(raw) {
	const blocks = [];
	const regex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
	let lastIndex = 0;
	let match = regex.exec(raw);
	while (match !== null) {
		if (match.index > lastIndex) blocks.push({
			type: "text",
			content: raw.slice(lastIndex, match.index)
		});
		blocks.push({
			type: "code",
			language: (match[1] || "text").toLowerCase(),
			content: match[2].replace(/\n$/, "")
		});
		lastIndex = match.index + match[0].length;
		match = regex.exec(raw);
	}
	if (lastIndex < raw.length) {
		const tail = raw.slice(lastIndex);
		const openMatch = tail.match(/```([a-zA-Z0-9_-]*)\n?([\s\S]*)$/);
		if (openMatch && openMatch.index !== void 0) {
			if (openMatch.index > 0) blocks.push({
				type: "text",
				content: tail.slice(0, openMatch.index)
			});
			blocks.push({
				type: "code",
				language: (openMatch[1] || "text").toLowerCase(),
				content: openMatch[2]
			});
		} else blocks.push({
			type: "text",
			content: tail
		});
	}
	return blocks;
}
function renderInline(line, keyPrefix) {
	const parts = [];
	const tokenRe = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;
	let last = 0;
	let m = tokenRe.exec(line);
	while (m !== null) {
		if (m.index > last) parts.push(line.slice(last, m.index));
		const tok = m[0];
		if (tok.startsWith("`")) parts.push({
			kind: "code",
			text: tok.slice(1, -1)
		});
		else if (tok.startsWith("**")) parts.push({
			kind: "bold",
			text: tok.slice(2, -2)
		});
		else if (tok.startsWith("*")) parts.push({
			kind: "italic",
			text: tok.slice(1, -1)
		});
		last = m.index + tok.length;
		m = tokenRe.exec(line);
	}
	if (last < line.length) parts.push(line.slice(last));
	return parts.map((p, idx) => {
		if (typeof p === "string") return /* @__PURE__ */ import_jsx_runtime.jsx("span", { children: p }, `${keyPrefix}-${idx}`);
		if (p.kind === "code") return /* @__PURE__ */ import_jsx_runtime.jsx("code", {
			className: "px-1.5 py-0.5 text-[12px] font-mono bg-slate-100 text-slate-900 rounded",
			children: p.text
		}, `${keyPrefix}-${idx}`);
		if (p.kind === "italic") return /* @__PURE__ */ import_jsx_runtime.jsx("em", {
			className: "italic text-slate-700",
			children: p.text
		}, `${keyPrefix}-${idx}`);
		return /* @__PURE__ */ import_jsx_runtime.jsx("strong", {
			className: "font-semibold text-slate-900",
			children: p.text
		}, `${keyPrefix}-${idx}`);
	});
}
function TextBlock({ content }) {
	const lines = content.split("\n");
	const elements = [];
	let listItems = [];
	let listOrdered = false;
	const flushList = (key) => {
		if (listItems.length === 0) return;
		if (listOrdered) elements.push(/* @__PURE__ */ import_jsx_runtime.jsx("ol", {
			className: "list-decimal pl-5 space-y-1 my-2 text-sm text-slate-800",
			children: listItems.map((item, i) => /* @__PURE__ */ import_jsx_runtime.jsx("li", { children: renderInline(item, `${key}-li-${i}`) }, i))
		}, key));
		else elements.push(/* @__PURE__ */ import_jsx_runtime.jsx("ul", {
			className: "list-disc pl-5 space-y-1 my-2 text-sm text-slate-800",
			children: listItems.map((item, i) => /* @__PURE__ */ import_jsx_runtime.jsx("li", { children: renderInline(item, `${key}-li-${i}`) }, i))
		}, key));
		listItems = [];
	};
	lines.forEach((rawLine, idx) => {
		const trimmed = rawLine.trimEnd().trim();
		const ulMatch = trimmed.match(/^[-*]\s+(.*)$/);
		const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
		if (ulMatch) {
			if (listItems.length > 0 && listOrdered) flushList(`ol-${idx}`);
			listOrdered = false;
			listItems.push(ulMatch[1]);
			return;
		}
		if (olMatch) {
			if (listItems.length > 0 && !listOrdered) flushList(`ul-${idx}`);
			listOrdered = true;
			listItems.push(olMatch[1]);
			return;
		}
		flushList(`list-${idx}`);
		if (!trimmed) return;
		if (/^-{3,}$/.test(trimmed)) elements.push(/* @__PURE__ */ import_jsx_runtime.jsx("hr", { className: "my-3 border-slate-200" }, `hr-${idx}`));
		else if (trimmed.startsWith("> ")) elements.push(/* @__PURE__ */ import_jsx_runtime.jsx("div", {
			className: "my-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-md text-sm text-slate-700",
			children: renderInline(trimmed.slice(2), `bq-${idx}`)
		}, `bq-${idx}`));
		else if (trimmed.startsWith("### ")) elements.push(/* @__PURE__ */ import_jsx_runtime.jsx("h4", {
			className: "text-sm font-semibold text-slate-900 mt-3 mb-1",
			children: renderInline(trimmed.slice(4), `h4-${idx}`)
		}, `h4-${idx}`));
		else if (trimmed.startsWith("## ")) elements.push(/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
			className: "text-[15px] font-semibold text-slate-900 mt-3.5 mb-1",
			children: renderInline(trimmed.slice(3), `h3-${idx}`)
		}, `h3-${idx}`));
		else if (trimmed.startsWith("# ")) elements.push(/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
			className: "text-base font-semibold text-slate-900 mt-3.5 mb-1.5",
			children: renderInline(trimmed.slice(2), `h2-${idx}`)
		}, `h2-${idx}`));
		else elements.push(/* @__PURE__ */ import_jsx_runtime.jsx("p", {
			className: "text-sm leading-relaxed text-slate-800 my-1.5",
			children: renderInline(trimmed, `p-${idx}`)
		}, `p-${idx}`));
	});
	flushList("list-end");
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", { children: elements });
}
function detectFilePath(content, language) {
	const match = (content.split("\n")[0]?.trim() || "").match(/^(?:\/\/|#|<!--)\s*([a-zA-Z0-9._/\-]+\.[a-zA-Z0-9]+)(?:\s*-->)?$/);
	if (match) return match[1].replace(/^\/+/, "");
	return `builds/fold-build.${{
		html: "html",
		svg: "svg",
		kotlin: "kt",
		kt: "kt",
		xml: "xml",
		gradle: "gradle.kts",
		kts: "gradle.kts",
		typescript: "ts",
		ts: "ts",
		tsx: "tsx",
		javascript: "js",
		js: "js",
		python: "py",
		py: "py",
		json: "json",
		css: "css"
	}[language] || "txt"}`;
}
function CodeBlock({ language, content, onSaveToPreview, onAddToRepo, isStreaming }) {
	const [copied, setCopied] = import_react.useState(false);
	const [addedToRepo, setAddedToRepo] = import_react.useState(false);
	const [showInlinePreview, setShowInlinePreview] = import_react.useState(false);
	const isPreviewable = language === "html" || language === "svg";
	const detectedPath = import_react.useMemo(() => detectFilePath(content, language), [content, language]);
	const handleCopy = async () => {
		try {
			await navigator.clipboard.writeText(content);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1500);
		} catch {}
	};
	const handleDownload = () => {
		const filename = detectedPath.split("/").pop() || "fold-build.txt";
		const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	};
	const handleAdd = () => {
		if (!onAddToRepo) return;
		onAddToRepo(detectedPath, content, language || "text");
		setAddedToRepo(true);
		window.setTimeout(() => setAddedToRepo(false), 1800);
	};
	const srcDoc = language === "svg" ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f8fafc;">${content}</body></html>` : content;
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "my-2.5 border border-slate-200 rounded-lg overflow-hidden bg-white",
		children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "px-3 py-1.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2",
			children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
				className: "text-[11px] font-mono text-slate-600 flex-1 min-w-0 truncate",
				title: detectedPath,
				children: detectedPath.startsWith("builds/") ? language || "code" : detectedPath
			}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex items-center gap-1.5 shrink-0",
				children: [
					isPreviewable && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => {
							if (onSaveToPreview) onSaveToPreview(content, language);
							else setShowInlinePreview((v) => !v);
						},
						className: "inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded hover:bg-blue-100 cursor-pointer whitespace-nowrap",
						children: [showInlinePreview ? /* @__PURE__ */ import_jsx_runtime.jsx(EyeOff, { className: "w-3 h-3" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Eye, { className: "w-3 h-3" }), onSaveToPreview ? "Preview" : showInlinePreview ? "Hide" : "Preview"]
					}),
					onAddToRepo && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						disabled: isStreaming,
						onClick: handleAdd,
						className: "inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap",
						children: [addedToRepo ? /* @__PURE__ */ import_jsx_runtime.jsx(Check, { className: "w-3 h-3 text-emerald-700" }) : null, addedToRepo ? "Added" : "Add to Repo"]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: () => void handleCopy(),
						className: "inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer whitespace-nowrap",
						children: [copied ? /* @__PURE__ */ import_jsx_runtime.jsx(Check, { className: "w-3 h-3 text-emerald-700" }) : /* @__PURE__ */ import_jsx_runtime.jsx(Copy, { className: "w-3 h-3" }), copied ? "Copied" : "Copy"]
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
						type: "button",
						onClick: handleDownload,
						className: "inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50 cursor-pointer whitespace-nowrap",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3 h-3" }), "Save"]
					})
				]
			})]
		}), showInlinePreview && isPreviewable ? /* @__PURE__ */ import_jsx_runtime.jsx("iframe", {
			title: "Live build preview",
			srcDoc,
			sandbox: "allow-scripts",
			className: "w-full h-80 bg-white border-0"
		}) : /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
			className: "p-3 text-[12px] font-mono text-slate-800 overflow-x-auto leading-relaxed max-h-[360px]",
			children: /* @__PURE__ */ import_jsx_runtime.jsx("code", { children: content })
		})]
	});
}
function RichMessage({ content, onOpenPreview, onAddToRepo, isStreaming }) {
	const blocks = import_react.useMemo(() => parseCodeFences(content), [content]);
	return /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "space-y-1",
		children: blocks.map((block, idx) => block.type === "code" ? /* @__PURE__ */ import_jsx_runtime.jsx(CodeBlock, {
			language: block.language || "text",
			content: block.content,
			onSaveToPreview: onOpenPreview,
			onAddToRepo,
			isStreaming
		}, idx) : /* @__PURE__ */ import_jsx_runtime.jsx(TextBlock, { content: block.content }, idx))
	});
}
// src/components/ChatView.tsx
var SPECIALTY_META = {
	general: {
		label: "General",
		subtitle: "Full reasoning, everyday tasks, coding, and live HTML builds · runs server-side",
		suggestions: [
			"Explain how transformers learn in simple terms",
			"Write a TypeScript function to debounce API calls",
			"Build a working Pomodoro timer web app",
			"Plan a clean MVP roadmap for an Android habit tracker"
		]
	},
	android: {
		label: "Android",
		subtitle: "Kotlin, Jetpack Compose, Material 3, ViewModel & StateFlow + interactive phone mockup",
		suggestions: [
			"Build an Android habit tracker app in Kotlin and Jetpack Compose with Material 3",
			"Build an Android expense splitter screen with ViewModel and StateFlow",
			"Build a Jetpack Compose Pomodoro focus timer app with interactive phone preview",
			"Create a Room database + Repository layer for offline Android notes"
		]
	},
	web: {
		label: "Web Apps",
		subtitle: "Complete responsive single-file HTML/CSS/JS apps with instant live preview",
		suggestions: [
			"Build a clean kanban task board web app with drag-and-drop",
			"Build a markdown notes app with live preview and local storage",
			"Build a crisp unit and currency converter widget",
			"Build a playable retro snake game with high score tracking"
		]
	}
};
function ChatView({ mode, onChangeMode, specialty, onChangeSpecialty, modelName, step, maxSteps, lastTrainLoss, temperature, onChangeTemperature, messages, suggestions, onSendMessage, onClearChat, onQuickTrain, onAddBuildFile, savedBuildCount, onOpenRepo, isTraining, isResponding }) {
	const [draft, setDraft] = import_react.useState("");
	const [preview, setPreview] = import_react.useState(null);
	const [previewDevice, setPreviewDevice] = import_react.useState(specialty === "android" ? "phone" : "desktop");
	const [showPreviewSource, setShowPreviewSource] = import_react.useState(false);
	const endRef = import_react.useRef(null);
	import_react.useEffect(() => {
		endRef.current?.scrollIntoView({
			behavior: "smooth",
			block: "end"
		});
	}, [messages.length, messages[messages.length - 1]?.content]);
	import_react.useEffect(() => {
		if (specialty === "android") setPreviewDevice("phone");
		else if (specialty === "web") setPreviewDevice("desktop");
	}, [specialty]);
	const handleSubmit = (e) => {
		if (e) e.preventDefault();
		const trimmed = draft.trim();
		if (!trimmed || isResponding) return;
		setDraft("");
		onSendMessage(trimmed);
	};
	const activeMeta = SPECIALTY_META[specialty];
	const activeSuggestions = mode === "assistant" ? activeMeta.suggestions : suggestions;
	const isLowTrained = mode === "local" && step < 30;
	const previewSrcDoc = preview?.lang === "svg" ? `<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#f8fafc;">${preview.code}</body></html>` : preview?.code || "";
	const handleDownloadPreview = () => {
		if (!preview) return;
		const ext = preview.lang === "svg" ? "svg" : "html";
		const blob = new Blob([preview.code], { type: "text/plain;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `fold-build.${ext}`;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	};
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "flex flex-col h-[calc(100vh-7.5rem)] max-h-[860px] min-h-[540px]",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-200 shrink-0",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", { children: [/* @__PURE__ */ import_jsx_runtime.jsx("h1", {
					className: "text-2xl font-semibold tracking-tight text-slate-900",
					children: mode === "assistant" ? specialty === "android" ? "Fold Assistant · Android" : specialty === "web" ? "Fold Assistant · Web Apps" : "Fold Assistant" : modelName
				}), /* @__PURE__ */ import_jsx_runtime.jsx("p", {
					className: "text-xs text-slate-500 mt-1",
					children: mode === "assistant" ? activeMeta.subtitle : `Custom from-scratch transformer · step ${step} / ${maxSteps} · loss ${lastTrainLoss !== null ? lastTrainLoss.toFixed(3) : "—"}`
				})] }), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "flex flex-wrap items-center gap-2",
					children: [
						/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-1 p-1 bg-slate-100 rounded-md",
							role: "tablist",
							"aria-label": "Chat model mode",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								role: "tab",
								"aria-selected": mode === "assistant",
								onClick: () => onChangeMode("assistant"),
								className: `px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${mode === "assistant" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
								children: "Fold Assistant"
							}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
								type: "button",
								role: "tab",
								"aria-selected": mode === "local",
								onClick: () => onChangeMode("local"),
								className: `px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${mode === "local" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"}`,
								children: "Local Model"
							})]
						}),
						savedBuildCount > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: onOpenRepo,
							className: "px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 cursor-pointer whitespace-nowrap shrink-0",
							children: [
								"Repo Queue (",
								savedBuildCount,
								")"
							]
						}),
						mode === "local" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 text-xs",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("label", {
									htmlFor: "chat-temp",
									className: "text-slate-500 whitespace-nowrap",
									children: "Temp"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									id: "chat-temp",
									type: "range",
									min: .1,
									max: 1.5,
									step: .05,
									value: temperature,
									onChange: (e) => onChangeTemperature(Number(e.target.value)),
									className: "w-16 accent-blue-700"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-mono tabular-nums text-slate-700 w-7",
									children: temperature.toFixed(2)
								})
							]
						}),
						messages.length > 0 && /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
							type: "button",
							onClick: () => {
								setPreview(null);
								onClearChat();
							},
							className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx(RotateCcw, {
								className: "w-3.5 h-3.5",
								"aria-hidden": "true"
							}), "Clear"]
						})
					]
				})]
			}),
			mode === "assistant" && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex flex-wrap items-center justify-between gap-2 py-2.5 border-b border-slate-100 shrink-0",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "flex items-center gap-1",
					role: "tablist",
					"aria-label": "Assistant specialty",
					children: [
						"general",
						"android",
						"web"
					].map((key) => {
						const active = specialty === key;
						return /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							role: "tab",
							"aria-selected": active,
							onClick: () => onChangeSpecialty(key),
							className: `px-3 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${active ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900"}`,
							children: SPECIALTY_META[key].label
						}, key);
					})
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("span", {
					className: "text-[11px] text-slate-500",
					children: [
						"Click ",
						/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "font-medium text-slate-700",
							children: "Add to Repo"
						}),
						" on any code block to commit it straight to Fold AI"
					]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: `flex-1 min-h-0 flex gap-5 ${preview ? "flex-col lg:flex-row" : ""}`,
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: `flex flex-col min-h-0 min-w-0 ${preview ? "flex-1 lg:w-1/2" : "flex-1"}`,
					children: [
						isLowTrained && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "mt-4 p-3.5 border border-slate-200 rounded-lg bg-slate-50 flex flex-wrap items-center justify-between gap-3 shrink-0",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-xs text-slate-700",
								children: "Your local from-scratch model starts with random weights. Train it briefly to see it learn from your dataset."
							}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								disabled: isTraining,
								onClick: () => onQuickTrain(60),
								className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Zap, {
									className: "w-3.5 h-3.5",
									"aria-hidden": "true"
								}), "Train 60 Steps"]
							})]
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("div", {
							className: "flex-1 overflow-y-auto py-5 space-y-5 pr-1",
							children: messages.length === 0 ? /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "h-full flex flex-col items-center justify-center text-center px-4",
								children: [
									/* @__PURE__ */ import_jsx_runtime.jsx("h2", {
										className: "text-base font-semibold text-slate-900",
										children: mode === "assistant" ? specialty === "android" ? "Build Android apps in Kotlin & Jetpack Compose" : specialty === "web" ? "Build runnable web apps with live preview" : "Ask anything or build an app" : `Chat with ${modelName}`
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("p", {
										className: "text-sm text-slate-500 mt-1 max-w-md",
										children: mode === "assistant" ? specialty === "android" ? "Get complete Compose UI screens, ViewModels, Gradle config, and an interactive phone mockup you can click through live." : "Write, reason, debug, plan, or build runnable apps and save the files straight to your GitHub repository." : "Replies come directly from the custom transformer weights you train in the Training tab."
									}),
									/* @__PURE__ */ import_jsx_runtime.jsx("div", {
										className: "mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl w-full",
										children: activeSuggestions.map((q) => /* @__PURE__ */ import_jsx_runtime.jsx("button", {
											type: "button",
											onClick: () => onSendMessage(q),
											className: "text-left px-3.5 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer",
											children: q
										}, q))
									})
								]
							}) : /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [messages.map((msg) => /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: `flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
									className: `rounded-lg px-4 py-2.5 text-sm leading-relaxed break-words ${msg.role === "user" ? "max-w-[82%] bg-slate-900 text-white whitespace-pre-wrap" : msg.error ? "max-w-[92%] bg-red-50 border border-red-200 text-red-800 text-xs" : msg.mode === "local" ? "max-w-[88%] bg-slate-50 border border-slate-200 text-slate-900 font-mono text-[13px] whitespace-pre-wrap" : "max-w-[96%] bg-white border border-slate-200 text-slate-900 w-full"}`,
									children: msg.role === "assistant" && msg.mode !== "local" && !msg.error ? msg.content ? /* @__PURE__ */ import_jsx_runtime.jsx(RichMessage, {
										content: msg.content,
										isStreaming: Boolean(msg.streaming),
										onOpenPreview: (code, lang) => {
											setPreview({
												code,
												lang
											});
											setShowPreviewSource(false);
											if (specialty === "android") setPreviewDevice("phone");
										},
										onAddToRepo: onAddBuildFile
									}) : /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-xs text-slate-400",
										children: "Thinking…"
									}) : msg.role === "assistant" && msg.mode === "local" && msg.streaming && !msg.content ? /* @__PURE__ */ import_jsx_runtime.jsx("span", {
										className: "text-xs text-slate-500",
										children: "Generating locally on-device…"
									}) : msg.content
								}), /* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "mt-1 px-1 text-[11px] font-mono tabular-nums text-slate-400",
									children: msg.role === "user" ? "You" : msg.mode === "local" ? msg.streaming ? `${modelName} · generating locally…` : `${modelName} · step ${msg.step ?? step} · temp ${(msg.temperature ?? temperature).toFixed(2)}` : msg.streaming ? "Fold Assistant · streaming…" : "Fold Assistant"
								})]
							}, msg.id)), /* @__PURE__ */ import_jsx_runtime.jsx("div", { ref: endRef })] })
						}),
						/* @__PURE__ */ import_jsx_runtime.jsx("form", {
							onSubmit: handleSubmit,
							className: "pt-3 border-t border-slate-200 shrink-0",
							children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
								className: "flex items-center gap-2 p-2 border border-slate-200 rounded-lg bg-white focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15 transition-all",
								children: [/* @__PURE__ */ import_jsx_runtime.jsx("input", {
									type: "text",
									"aria-label": "Message input",
									value: draft,
									onChange: (e) => setDraft(e.target.value),
									placeholder: mode === "assistant" ? specialty === "android" ? "Describe the Android app or screen to build…" : "Ask a question or describe something to build…" : "Ask your local trained model…",
									className: "flex-1 px-2 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none bg-transparent"
								}), /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "submit",
									disabled: !draft.trim() || isResponding,
									"aria-label": "Send message",
									className: "inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap shrink-0",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(ArrowUp, {
										className: "w-3.5 h-3.5",
										"aria-hidden": "true"
									}), isResponding ? "Sending…" : "Send"]
								})]
							})
						})
					]
				}), preview && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
					className: "lg:w-1/2 mt-4 border border-slate-200 rounded-lg bg-white flex flex-col min-h-[380px] overflow-hidden",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "px-3.5 py-2.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-xs font-semibold text-slate-900",
							children: previewDevice === "phone" ? "Phone Preview" : "Live Build Preview"
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-1.5",
							children: [
								!showPreviewSource && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
									className: "flex items-center gap-0.5 p-0.5 bg-slate-200/70 rounded",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										"aria-label": "Desktop preview frame",
										onClick: () => setPreviewDevice("desktop"),
										className: `p-1 rounded cursor-pointer ${previewDevice === "desktop" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"}`,
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Monitor, { className: "w-3.5 h-3.5" })
									}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
										type: "button",
										"aria-label": "Phone preview frame",
										onClick: () => setPreviewDevice("phone"),
										className: `p-1 rounded cursor-pointer ${previewDevice === "phone" ? "bg-white text-slate-900 shadow-2xs" : "text-slate-500"}`,
										children: /* @__PURE__ */ import_jsx_runtime.jsx(Smartphone, { className: "w-3.5 h-3.5" })
									})]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: () => setShowPreviewSource((v) => !v),
									className: "inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(CodeXml, { className: "w-3 h-3" }), showPreviewSource ? "Preview" : "Source"]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
									type: "button",
									onClick: handleDownloadPreview,
									className: "inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 cursor-pointer",
									children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, { className: "w-3 h-3" }), "Save"]
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("button", {
									type: "button",
									"aria-label": "Close live preview",
									onClick: () => setPreview(null),
									className: "p-1 text-slate-500 hover:text-slate-900 cursor-pointer",
									children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-4 h-4" })
								})
							]
						})]
					}), showPreviewSource ? /* @__PURE__ */ import_jsx_runtime.jsx("pre", {
						className: "flex-1 p-4 text-[11px] font-mono text-slate-800 overflow-auto leading-relaxed",
						children: /* @__PURE__ */ import_jsx_runtime.jsx("code", { children: preview.code })
					}) : previewDevice === "phone" ? /* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "flex-1 bg-slate-100/80 flex items-center justify-center p-4 overflow-auto",
						children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "w-[340px] h-[640px] max-h-full bg-white rounded-[28px] border-[6px] border-slate-900 shadow-lg overflow-hidden flex flex-col",
							children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
								className: "h-5 bg-slate-900 flex items-center justify-center shrink-0",
								children: /* @__PURE__ */ import_jsx_runtime.jsx("div", { className: "w-16 h-1.5 rounded-full bg-slate-700" })
							}), /* @__PURE__ */ import_jsx_runtime.jsx("iframe", {
								title: "Fold Assistant mobile preview",
								srcDoc: previewSrcDoc,
								sandbox: "allow-scripts",
								className: "flex-1 w-full bg-white border-0"
							})]
						})
					}) : /* @__PURE__ */ import_jsx_runtime.jsx("iframe", {
						title: "Fold Assistant live app preview",
						srcDoc: previewSrcDoc,
						sandbox: "allow-scripts",
						className: "flex-1 w-full bg-white border-0"
					})]
				})]
			})
		]
	});
}
// src/hooks/usePWAInstall.ts
function usePWAInstall() {
	const [deferredPrompt, setDeferredPrompt] = import_react.useState(null);
	const [isInstalled, setIsInstalled] = import_react.useState(false);
	const [isIOS, setIsIOS] = import_react.useState(false);
	import_react.useEffect(() => {
		const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
		setIsInstalled(isStandalone);
		const userAgent = window.navigator.userAgent.toLowerCase();
		setIsIOS(/iphone|ipad|ipod/.test(userAgent));
		const handleBeforeInstallPrompt = (e) => {
			e.preventDefault();
			setDeferredPrompt(e);
		};
		const handleAppInstalled = () => {
			setIsInstalled(true);
			setDeferredPrompt(null);
		};
		window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
		window.addEventListener("appinstalled", handleAppInstalled);
		return () => {
			window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
			window.removeEventListener("appinstalled", handleAppInstalled);
		};
	}, []);
	const install = async () => {
		if (!deferredPrompt) return false;
		await deferredPrompt.prompt();
		const { outcome } = await deferredPrompt.userChoice;
		if (outcome === "accepted") {
			setIsInstalled(true);
			setDeferredPrompt(null);
			return true;
		}
		return false;
	};
	return {
		isInstallable: Boolean(deferredPrompt),
		isInstalled,
		isIOS,
		install
	};
}
// src/components/PWAInstallButton.tsx
function PWAInstallButton() {
	const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
	const [showIOSGuide, setShowIOSGuide] = import_react.useState(false);
	if (isInstalled) return null;
	if (isInstallable) return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
		type: "button",
		onClick: () => void install(),
		className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, {
			className: "w-3.5 h-3.5",
			"aria-hidden": "true"
		}), "Install App"]
	});
	if (isIOS) return /* @__PURE__ */ import_jsx_runtime.jsxs(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ import_jsx_runtime.jsxs("button", {
		type: "button",
		onClick: () => setShowIOSGuide(true),
		className: "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer",
		children: [/* @__PURE__ */ import_jsx_runtime.jsx(Download, {
			className: "w-3.5 h-3.5",
			"aria-hidden": "true"
		}), "Install on iOS"]
	}), showIOSGuide && /* @__PURE__ */ import_jsx_runtime.jsx("div", {
		className: "fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4",
		children: /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
			className: "w-full max-w-sm rounded-lg bg-white p-5 border border-slate-200 shadow-xl space-y-3",
			children: [
				/* @__PURE__ */ import_jsx_runtime.jsx("h3", {
					className: "text-sm font-semibold text-slate-900",
					children: "Install Fold AI Studio"
				}),
				/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
					className: "text-xs text-slate-600 leading-relaxed",
					children: [
						"1. Tap the ",
						/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Share" }),
						" button in Safari.",
						/* @__PURE__ */ import_jsx_runtime.jsx("br", {}),
						"2. Scroll down and tap ",
						/* @__PURE__ */ import_jsx_runtime.jsx("strong", { children: "Add to Home Screen" }),
						"."
					]
				}),
				/* @__PURE__ */ import_jsx_runtime.jsx("button", {
					type: "button",
					onClick: () => setShowIOSGuide(false),
					className: "w-full rounded-md bg-slate-900 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer",
					children: "Close"
				})
			]
		})
	})] });
	return null;
}
// src/App.tsx
var DEFAULT_PRESET = DATASET_PRESETS[0];
var DEFAULT_TRAINING_CONFIG = { ...PRETRAINED_META.trainingConfig };
function makeInitialModelConfig(vocabSize) {
	return {
		...PRETRAINED_META.modelConfig,
		vocabSize
	};
}
var NAV_ITEMS = [
	{
		id: "training",
		label: "Training",
		icon: Activity
	},
	{
		id: "chat",
		label: "Chat",
		icon: MessageSquare
	},
	{
		id: "architecture",
		label: "Architecture",
		icon: Layers
	},
	{
		id: "dataset",
		label: "Dataset",
		icon: Database
	},
	{
		id: "playground",
		label: "Playground",
		icon: Terminal
	},
	{
		id: "repository",
		label: "Repository",
		icon: GitFork
	}
];
function App() {
	const [activeTab, setActiveTab] = import_react.useState("training");
	const [mobileNavOpen, setMobileNavOpen] = import_react.useState(false);
	const [presetId, setPresetId] = import_react.useState(DEFAULT_PRESET.id);
	const [corpus, setCorpus] = import_react.useState(() => {
		try {
			return window.localStorage.getItem("fold_studio_corpus_v3") || DEFAULT_PRESET.text;
		} catch {
			return DEFAULT_PRESET.text;
		}
	});
	const tokenizer = import_react.useMemo(() => CharTokenizer.fromCorpus(corpus), [corpus]);
	const { trainIds, valIds } = import_react.useMemo(() => splitTrainVal(tokenizer.encode(corpus), .85), [tokenizer, corpus]);
	const [modelConfig, setModelConfig] = import_react.useState(() => makeInitialModelConfig(CharTokenizer.fromCorpus(corpus).vocabSize));
	const [trainingConfig, setTrainingConfig] = import_react.useState(DEFAULT_TRAINING_CONFIG);
	const [targetFolder, setTargetFolder] = import_react.useState("models/fold-core-1m");
	const initialUsePretrained = corpus === DEFAULT_PRESET.text && tokenizer.vocabSize === PRETRAINED_META.modelConfig.vocabSize;
	const modelRef = import_react.useRef(new FoldTransformer(makeInitialModelConfig(tokenizer.vocabSize)));
	const pretrainedLoadedRef = import_react.useRef(false);
	const rngRef = import_react.useRef(createSeededRng(2026));
	const timerRef = import_react.useRef(null);
	const isTrainingRef = import_react.useRef(false);
	const [isLoadingWeights, setIsLoadingWeights] = import_react.useState(initialUsePretrained);
	const [isTraining, setIsTraining] = import_react.useState(false);
	const [step, setStep] = import_react.useState(() => initialUsePretrained ? PRETRAINED_META.step : 0);
	const [tokensSeen, setTokensSeen] = import_react.useState(() => initialUsePretrained ? PRETRAINED_META.tokensSeen : 0);
	const [lastTrainLoss, setLastTrainLoss] = import_react.useState(() => initialUsePretrained ? PRETRAINED_META.lastTrainLoss : null);
	const [lastValLoss, setLastValLoss] = import_react.useState(() => initialUsePretrained ? PRETRAINED_META.lastValLoss : null);
	const [history, setHistory] = import_react.useState(() => initialUsePretrained ? PRETRAINED_META.history : []);
	const [liveSample, setLiveSample] = import_react.useState(() => initialUsePretrained ? PRETRAINED_META.sample : "");
	const [weightStats, setWeightStats] = import_react.useState(() => modelRef.current.exportWeightStats());
	const [prompt, setPrompt] = import_react.useState(DEFAULT_PRESET.samplePrompt);
	const [temperature, setTemperature] = import_react.useState(.75);
	const [topK, setTopK] = import_react.useState(8);
	const [maxNewTokens, setMaxNewTokens] = import_react.useState(64);
	const [generation, setGeneration] = import_react.useState(null);
	const [attention, setAttention] = import_react.useState(null);
	const [ghConnected, setGhConnected] = import_react.useState(false);
	const [ghLogin, setGhLogin] = import_react.useState(null);
	const [bundleVersion, setBundleVersion] = import_react.useState(0);
	const [chatMode, setChatMode] = import_react.useState(() => {
		if (typeof window !== "undefined" && window.location.hostname === "appassets.androidplatform.net") return "local";
		if (typeof navigator !== "undefined" && !navigator.onLine) return "local";
		return "assistant";
	});
	const [assistantSpecialty, setAssistantSpecialty] = import_react.useState("android");
	const [assistantMessages, setAssistantMessages] = import_react.useState([]);
	const [localChatMessages, setLocalChatMessages] = import_react.useState([]);
	const [chatTemperature, setChatTemperature] = import_react.useState(.25);
	const [isAssistantStreaming, setIsAssistantStreaming] = import_react.useState(false);
	const [isLocalGenerating, setIsLocalGenerating] = import_react.useState(false);
	const [savedBuildFiles, setSavedBuildFiles] = import_react.useState([]);
	import_react.useEffect(() => {
		try {
			window.localStorage.setItem("fold_studio_corpus_v3", corpus);
		} catch {}
	}, [corpus]);
	import_react.useEffect(() => {
		if (!initialUsePretrained || pretrainedLoadedRef.current) return;
		let cancelled = false;
		setIsLoadingWeights(true);
		fetchPretrainedWeights(PRETRAINED_META.weightsUrl).then((weights) => {
			if (cancelled) return;
			const m = modelRef.current;
			if (m.parameterCount !== weights.length) return;
			m.loadWeightsBinary(weights);
			m.step = PRETRAINED_META.step;
			m.tokensSeen = PRETRAINED_META.tokensSeen;
			m.lastTrainLoss = PRETRAINED_META.lastTrainLoss;
			m.lastValLoss = PRETRAINED_META.lastValLoss;
			pretrainedLoadedRef.current = true;
			setStep(m.step);
			setTokensSeen(m.tokensSeen);
			setLastTrainLoss(m.lastTrainLoss);
			setLastValLoss(m.lastValLoss);
			setHistory(PRETRAINED_META.history);
			setLiveSample(PRETRAINED_META.sample);
			setWeightStats(m.exportWeightStats());
			setAttention(m.inspectAttention(prompt, tokenizer));
			setBundleVersion((v) => v + 1);
		}).catch(() => {}).finally(() => {
			if (!cancelled) setIsLoadingWeights(false);
		});
		return () => {
			cancelled = true;
		};
	}, []);
	import_react.useEffect(() => {
		setModelConfig((prev) => prev.vocabSize === tokenizer.vocabSize ? prev : {
			...prev,
			vocabSize: tokenizer.vocabSize
		});
	}, [tokenizer.vocabSize]);
	const stopLoop = import_react.useCallback(() => {
		isTrainingRef.current = false;
		setIsTraining(false);
		if (timerRef.current !== null) {
			window.clearTimeout(timerRef.current);
			timerRef.current = null;
		}
	}, []);
	const syncModelSnapshot = import_react.useCallback((forceSample = false) => {
		const m = modelRef.current;
		setStep(m.step);
		setTokensSeen(m.tokensSeen);
		setLastTrainLoss(m.lastTrainLoss);
		setLastValLoss(m.lastValLoss);
		setWeightStats(m.exportWeightStats());
		if (forceSample || m.step > 0 && m.step % trainingConfig.sampleInterval === 0) {
			const res = m.generate(prompt, tokenizer, {
				maxNewTokens: 56,
				temperature: .7,
				topK: 6,
				seed: 42 + m.step
			});
			setLiveSample(res.fullText);
		}
	}, [
		prompt,
		tokenizer,
		trainingConfig.sampleInterval
	]);
	const runSingleStep = import_react.useCallback((forceSample = false) => {
		if (modelRef.current.config.vocabSize !== tokenizer.vocabSize) {
			const rebuiltCfg = {
				...modelConfig,
				vocabSize: tokenizer.vocabSize
			};
			modelRef.current = new FoldTransformer(rebuiltCfg);
			rngRef.current = createSeededRng(rebuiltCfg.seed);
		}
		const activeModel = modelRef.current;
		const t0 = performance.now();
		const res = activeModel.trainStep(trainIds, trainingConfig, rngRef.current);
		const ms = performance.now() - t0;
		let valLoss = null;
		if (activeModel.step === 1 || activeModel.step % trainingConfig.evalInterval === 0) {
			valLoss = activeModel.evaluateLoss(valIds, 4, 777);
			activeModel.lastValLoss = valLoss;
		}
		const metric = {
			step: activeModel.step,
			trainLoss: res.loss,
			valLoss,
			gradNorm: res.gradNorm,
			learningRate: res.lr,
			tokensSeen: activeModel.tokensSeen,
			msPerStep: ms
		};
		setHistory((prev) => [...prev, metric]);
		syncModelSnapshot(forceSample);
		return metric;
	}, [
		modelConfig,
		syncModelSnapshot,
		tokenizer.vocabSize,
		trainIds,
		trainingConfig,
		valIds
	]);
	const rebuildModel = import_react.useCallback((overrideCfg) => {
		stopLoop();
		const nextCfg = {
			...overrideCfg ?? modelConfig,
			vocabSize: tokenizer.vocabSize
		};
		setModelConfig(nextCfg);
		modelRef.current = new FoldTransformer(nextCfg);
		rngRef.current = createSeededRng(nextCfg.seed);
		setStep(0);
		setTokensSeen(0);
		setLastTrainLoss(null);
		setLastValLoss(null);
		setHistory([]);
		setLiveSample("");
		setGeneration(null);
		setAttention(modelRef.current.inspectAttention(prompt, tokenizer));
		setWeightStats(modelRef.current.exportWeightStats());
		setBundleVersion((v) => v + 1);
	}, [
		modelConfig,
		prompt,
		stopLoop,
		tokenizer
	]);
	import_react.useEffect(() => {
		if (!initialUsePretrained) setAttention(modelRef.current.inspectAttention(prompt, tokenizer));
	}, []);
	const runTick = import_react.useCallback(() => {
		if (!isTrainingRef.current) return;
		if (modelRef.current.step >= trainingConfig.maxSteps) {
			stopLoop();
			setBundleVersion((v) => v + 1);
			return;
		}
		runSingleStep(false);
		timerRef.current = window.setTimeout(runTick, 16);
	}, [
		runSingleStep,
		stopLoop,
		trainingConfig.maxSteps
	]);
	const handleToggleTrain = import_react.useCallback(() => {
		if (isTrainingRef.current) {
			stopLoop();
			setBundleVersion((v) => v + 1);
			return;
		}
		if (modelRef.current.step >= trainingConfig.maxSteps) rebuildModel();
		isTrainingRef.current = true;
		setIsTraining(true);
		timerRef.current = window.setTimeout(runTick, 16);
	}, [
		rebuildModel,
		runTick,
		stopLoop,
		trainingConfig.maxSteps
	]);
	import_react.useEffect(() => {
		return () => {
			if (timerRef.current !== null) window.clearTimeout(timerRef.current);
		};
	}, []);
	const handleRunBurst = () => {
		if (isTrainingRef.current) return;
		for (let i = 0; i < 20; i += 1) runSingleStep(i === 19);
		setBundleVersion((v) => v + 1);
	};
	const handleSelectPreset = (id) => {
		const preset = DATASET_PRESETS.find((p) => p.id === id);
		if (!preset) return;
		stopLoop();
		setPresetId(preset.id);
		setCorpus(preset.text);
		setPrompt(preset.samplePrompt);
		const nextTok = CharTokenizer.fromCorpus(preset.text);
		const nextCfg = {
			...modelConfig,
			vocabSize: nextTok.vocabSize
		};
		setModelConfig(nextCfg);
		modelRef.current = new FoldTransformer(nextCfg);
		rngRef.current = createSeededRng(nextCfg.seed);
		setStep(0);
		setTokensSeen(0);
		setLastTrainLoss(null);
		setLastValLoss(null);
		setHistory([]);
		setLiveSample("");
		setGeneration(null);
		setAttention(modelRef.current.inspectAttention(preset.samplePrompt, nextTok));
		setWeightStats(modelRef.current.exportWeightStats());
		setBundleVersion((v) => v + 1);
	};
	const handleChangeCorpus = (nextText) => {
		stopLoop();
		setPresetId("custom");
		setCorpus(nextText);
		const nextTok = CharTokenizer.fromCorpus(nextText);
		if (nextTok.vocabSize !== modelRef.current.config.vocabSize) {
			const nextCfg = {
				...modelConfig,
				vocabSize: nextTok.vocabSize
			};
			setModelConfig(nextCfg);
			modelRef.current = new FoldTransformer(nextCfg);
			setStep(0);
			setTokensSeen(0);
			setLastTrainLoss(null);
			setLastValLoss(null);
			setHistory([]);
			setWeightStats(modelRef.current.exportWeightStats());
		}
	};
	const handleGenerate = () => {
		const res = modelRef.current.generate(prompt, tokenizer, {
			maxNewTokens,
			temperature,
			topK,
			seed: Date.now()
		});
		setGeneration(res);
		setAttention(modelRef.current.inspectAttention(prompt, tokenizer));
	};
	const handleRefreshAttention = (text) => {
		setAttention(modelRef.current.inspectAttention(text, tokenizer));
	};
	const handleQuickTrain = (count) => {
		if (isTrainingRef.current) return;
		for (let i = 0; i < count; i += 1) runSingleStep(i === count - 1);
		setBundleVersion((v) => v + 1);
	};
	const handleSendChatMessage = async (text) => {
		const userMsg = {
			id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
			role: "user",
			content: text,
			mode: chatMode
		};
		if (chatMode === "local") {
			const isQaDataset = presetId === "fold-logic" || corpus.includes("Q: ");
			const formattedPrompt = isQaDataset ? `Q: ${text}\nA: ` : text;
			const replyId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
			setLocalChatMessages((prev) => [
				...prev,
				userMsg,
				{
					id: replyId,
					role: "assistant",
					content: "",
					mode: "local",
					streaming: true
				}
			]);
			setIsLocalGenerating(true);
			window.setTimeout(() => {
				try {
					let reply = modelRef.current.generate(formattedPrompt, tokenizer, {
						maxNewTokens: 64,
						temperature: chatTemperature,
						topK: 3,
						seed: 42
					}).completion;
					if (isQaDataset) {
						const stopIdx = reply.search(/\n\s*\n|\nQ:/);
						if (stopIdx > 0) reply = reply.slice(0, stopIdx);
					}
					const cleanedReply = reply.trim() || "(empty response — try training a few more steps)";
					setLocalChatMessages((prev) => prev.map((m) => m.id === replyId ? {
						...m,
						content: cleanedReply,
						streaming: false,
						step: modelRef.current.step,
						temperature: chatTemperature
					} : m));
				} finally {
					setIsLocalGenerating(false);
				}
			}, 20);
			return;
		}
		const replyId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
		const historyPayload = [...assistantMessages, userMsg].filter((m) => !m.error && m.content.trim().length > 0).map((m) => ({
			role: m.role,
			content: m.content
		}));
		setAssistantMessages((prev) => [
			...prev,
			userMsg,
			{
				id: replyId,
				role: "assistant",
				content: "",
				mode: "assistant",
				streaming: true
			}
		]);
		setIsAssistantStreaming(true);
		try {
			const resp = await fetch("/api/assistant/chat", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					messages: historyPayload,
					specialty: assistantSpecialty
				})
			});
			if (!resp.ok || !resp.body) {
				const errData = await resp.json().catch(() => ({}));
				throw new Error(errData.error || `Request failed (${resp.status})`);
			}
			const reader = resp.body.getReader();
			const decoder = new TextDecoder();
			let buffer = "";
			let accumulated = "";
			while (true) {
				const { value, done } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });
				const events = buffer.split("\n\n");
				buffer = events.pop() || "";
				for (const chunk of events) {
					const line = chunk.trim();
					if (!line.startsWith("data:")) continue;
					const jsonStr = line.slice(5).trim();
					if (!jsonStr) continue;
					const evt = JSON.parse(jsonStr);
					if (evt.type === "delta" && evt.text) {
						accumulated += evt.text;
						const snapshot = accumulated;
						setAssistantMessages((prev) => prev.map((m) => m.id === replyId ? {
							...m,
							content: snapshot
						} : m));
					} else if (evt.type === "error") throw new Error(evt.error || "Assistant returned an error.");
				}
			}
			setAssistantMessages((prev) => prev.map((m) => m.id === replyId ? {
				...m,
				streaming: false
			} : m));
		} catch (err) {
			const message = err instanceof Error ? err.message : "Unable to reach Fold Assistant.";
			setAssistantMessages((prev) => prev.map((m) => m.id === replyId ? {
				...m,
				content: message,
				streaming: false,
				error: true
			} : m));
		} finally {
			setIsAssistantStreaming(false);
		}
	};
	const handleChangeModelConfig = (patch) => {
		setModelConfig((prev) => {
			const merged = {
				...prev,
				...patch
			};
			if (patch.name && !patch.slug) merged.slug = slugifyModelName(patch.name);
			return merged;
		});
	};
	const handleAddBuildFile = import_react.useCallback((rawPath, content, language) => {
		const cleanPath = rawPath.replace(/^\/+/, "").replace(/\.\./g, "").trim() || "builds/file.txt";
		setSavedBuildFiles((prev) => {
			const nextEntry = {
				path: cleanPath,
				language,
				description: "Added from Fold Assistant chat build",
				content
			};
			const existingIdx = prev.findIndex((f) => f.path === cleanPath);
			if (existingIdx >= 0) {
				const copy = [...prev];
				copy[existingIdx] = nextEntry;
				return copy;
			}
			return [...prev, nextEntry];
		});
	}, []);
	const generatedFiles = import_react.useMemo(() => {
		if (activeTab !== "repository") return [];
		const m = modelRef.current;
		const isLarge = m.parameterCount > 2e5;
		const ckpt = isLarge ? {
			format: "fold-ai-checkpoint-v1",
			createdAt: (/* @__PURE__ */ new Date()).toISOString(),
			modelConfig: { ...m.config },
			trainingConfig: { ...trainingConfig },
			tokenizer: tokenizer.toJSON(),
			step: m.step,
			tokensSeen: m.tokensSeen,
			lastTrainLoss: m.lastTrainLoss,
			lastValLoss: m.lastValLoss,
			weights: {}
		} : m.exportCheckpoint(trainingConfig, tokenizer);
		const binaryInfo = isLarge ? {
			url: PRETRAINED_META.weightsUrl,
			bytes: m.parameterCount * 4
		} : void 0;
		const merged = [...generateModelBundle(targetFolder, m.config, trainingConfig, tokenizer, ckpt, binaryInfo)];
		for (const bf of savedBuildFiles) if (!merged.some((f) => f.path === bf.path)) merged.push(bf);
		return merged;
	}, [
		activeTab,
		bundleVersion,
		targetFolder,
		trainingConfig,
		tokenizer,
		savedBuildFiles
	]);
	const activePreset = DATASET_PRESETS.find((p) => p.id === presetId);
	const activeDatasetLabel = activePreset ? activePreset.name : "Custom Corpus";
	const activeTabLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? "Training";
	const handleAuthChanged = import_react.useCallback((connected, login) => {
		setGhConnected(connected);
		setGhLogin(login);
	}, []);
	return /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
		className: "min-h-screen bg-white text-slate-900 flex",
		children: [
			/* @__PURE__ */ import_jsx_runtime.jsxs("aside", {
				className: "hidden md:flex md:flex-col w-60 shrink-0 border-r border-slate-200 bg-slate-50/70",
				children: [
					/* @__PURE__ */ import_jsx_runtime.jsx("div", {
						className: "h-14 px-5 border-b border-slate-200 flex items-center",
						children: /* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0",
							children: "Fold AI Studio"
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsx("nav", {
						className: "flex-1 p-3 space-y-1",
						"aria-label": "Workspace sections",
						children: NAV_ITEMS.map((item) => {
							const Icon = item.icon;
							const active = activeTab === item.id;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => setActiveTab(item.id),
								className: `w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${active ? "bg-white text-slate-900 shadow-xs border border-slate-200/80" : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/70 border border-transparent"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, {
									className: `w-4 h-4 shrink-0 ${active ? "text-blue-700" : "text-slate-400"}`,
									"aria-hidden": "true"
								}), item.label]
							}, item.id);
						})
					}),
					/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "p-4 border-t border-slate-200 space-y-1.5 text-xs",
						children: [
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "font-medium text-slate-800 truncate",
								children: modelConfig.name
							}),
							/* @__PURE__ */ import_jsx_runtime.jsxs("p", {
								className: "font-mono tabular-nums text-slate-500",
								children: [
									modelRef.current.parameterCount.toLocaleString(),
									" params · step ",
									step
								]
							}),
							/* @__PURE__ */ import_jsx_runtime.jsx("p", {
								className: "text-slate-500 truncate",
								children: ghConnected && ghLogin ? `GitHub: ${ghLogin}` : "GitHub not connected"
							})
						]
					})
				]
			}),
			mobileNavOpen && /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "fixed inset-0 z-50 md:hidden flex",
				children: [/* @__PURE__ */ import_jsx_runtime.jsx("div", {
					className: "fixed inset-0 bg-slate-900/30",
					onClick: () => setMobileNavOpen(false)
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("aside", {
					className: "relative w-64 max-w-[80vw] bg-white border-r border-slate-200 flex flex-col",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "h-14 px-4 border-b border-slate-200 flex items-center justify-between",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("span", {
							className: "text-base font-bold tracking-tight text-slate-900",
							children: "Fold AI Studio"
						}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							"aria-label": "Close navigation",
							onClick: () => setMobileNavOpen(false),
							className: "p-1.5 text-slate-600 hover:text-slate-900",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(X, { className: "w-5 h-5" })
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsx("nav", {
						className: "p-3 space-y-1",
						children: NAV_ITEMS.map((item) => {
							const Icon = item.icon;
							const active = activeTab === item.id;
							return /* @__PURE__ */ import_jsx_runtime.jsxs("button", {
								type: "button",
								onClick: () => {
									setActiveTab(item.id);
									setMobileNavOpen(false);
								},
								className: `w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-md ${active ? "bg-slate-100 text-slate-900" : "text-slate-600"}`,
								children: [/* @__PURE__ */ import_jsx_runtime.jsx(Icon, {
									className: "w-4 h-4",
									"aria-hidden": "true"
								}), item.label]
							}, item.id);
						})
					})]
				})]
			}),
			/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
				className: "flex-1 min-w-0 flex flex-col",
				children: [/* @__PURE__ */ import_jsx_runtime.jsxs("header", {
					className: "h-14 px-4 md:px-8 border-b border-slate-200 bg-white flex items-center justify-between gap-4 shrink-0 sticky top-0 z-20",
					children: [/* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-3 min-w-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							"aria-label": "Open navigation",
							onClick: () => setMobileNavOpen(true),
							className: "md:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md",
							children: /* @__PURE__ */ import_jsx_runtime.jsx(Menu, { className: "w-5 h-5" })
						}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
							className: "flex items-center gap-2 text-sm min-w-0",
							children: [
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-slate-500 whitespace-nowrap shrink-0 hidden sm:inline",
									children: "Fold AI Studio"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "text-slate-300 hidden sm:inline",
									"aria-hidden": "true",
									children: "/"
								}),
								/* @__PURE__ */ import_jsx_runtime.jsx("span", {
									className: "font-semibold text-slate-900 truncate",
									children: activeTabLabel
								})
							]
						})]
					}), /* @__PURE__ */ import_jsx_runtime.jsxs("div", {
						className: "flex items-center gap-2 shrink-0",
						children: [/* @__PURE__ */ import_jsx_runtime.jsx(PWAInstallButton, {}), /* @__PURE__ */ import_jsx_runtime.jsx("button", {
							type: "button",
							onClick: () => setActiveTab(activeTab === "repository" ? "training" : "repository"),
							className: "inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer",
							children: activeTab === "repository" ? "Back to Training" : "Export Model"
						})]
					})]
				}), /* @__PURE__ */ import_jsx_runtime.jsxs("main", {
					className: "flex-1 p-4 md:p-8 max-w-[1240px] w-full mx-auto",
					children: [
						activeTab === "training" && /* @__PURE__ */ import_jsx_runtime.jsx(TrainingView, {
							modelConfig,
							trainingConfig,
							parameterCount: modelRef.current.parameterCount,
							isTraining,
							step,
							tokensSeen,
							lastTrainLoss,
							lastValLoss,
							history,
							liveSample,
							weightStats,
							datasetName: activeDatasetLabel,
							onToggleTrain: handleToggleTrain,
							onStepOnce: () => {
								runSingleStep(true);
								setBundleVersion((v) => v + 1);
							},
							onRunBurst: handleRunBurst,
							onResetModel: () => rebuildModel(),
							onChangeTrainingConfig: (patch) => setTrainingConfig((prev) => ({
								...prev,
								...patch
							})),
							onOpenPlayground: () => {
								if (!generation) handleGenerate();
								setActiveTab("playground");
							},
							onOpenRepo: () => setActiveTab("repository"),
							isLoadingWeights
						}),
						activeTab === "chat" && /* @__PURE__ */ import_jsx_runtime.jsx(ChatView, {
							mode: chatMode,
							onChangeMode: setChatMode,
							specialty: assistantSpecialty,
							onChangeSpecialty: setAssistantSpecialty,
							modelName: modelConfig.name,
							step,
							maxSteps: trainingConfig.maxSteps,
							lastTrainLoss,
							temperature: chatTemperature,
							onChangeTemperature: setChatTemperature,
							messages: chatMode === "assistant" ? assistantMessages : localChatMessages,
							suggestions: presetId === "ts-micro" ? [
								"export function clamp",
								"export function dot",
								"export function relu"
							] : presetId === "verse" ? [
								"Bright signals ",
								"The morning matrix ",
								"No borrowed engine "
							] : presetId === "kotlin-compose" ? [
								"@Composable\nfun ",
								"data class HomeUiState",
								"class HomeViewModel"
							] : [
								"Who are you?",
								"How do I build an Android screen?",
								"Can you run offline?",
								"How does attention work?"
							],
							onSendMessage: (msg) => {
								handleSendChatMessage(msg);
							},
							onClearChat: () => {
								if (chatMode === "assistant") setAssistantMessages([]);
								else setLocalChatMessages([]);
							},
							onQuickTrain: handleQuickTrain,
							onAddBuildFile: handleAddBuildFile,
							savedBuildCount: savedBuildFiles.length,
							onOpenRepo: () => setActiveTab("repository"),
							isTraining,
							isResponding: chatMode === "assistant" ? isAssistantStreaming : isLocalGenerating
						}),
						activeTab === "architecture" && /* @__PURE__ */ import_jsx_runtime.jsx(ArchitectureView, {
							modelConfig,
							trainingConfig,
							targetFolder,
							onChangeTargetFolder: setTargetFolder,
							onChangeModelConfig: handleChangeModelConfig,
							onChangeTrainingConfig: (patch) => setTrainingConfig((prev) => ({
								...prev,
								...patch
							})),
							onRebuildModel: () => {
								rebuildModel();
								setActiveTab("training");
							}
						}),
						activeTab === "dataset" && /* @__PURE__ */ import_jsx_runtime.jsx(DatasetView, {
							activePresetId: presetId,
							corpus,
							tokenizer,
							trainCount: trainIds.length,
							valCount: valIds.length,
							onSelectPreset: handleSelectPreset,
							onChangeCorpus: handleChangeCorpus
						}),
						activeTab === "playground" && /* @__PURE__ */ import_jsx_runtime.jsx(PlaygroundView, {
							prompt,
							onChangePrompt: setPrompt,
							temperature,
							onChangeTemperature: setTemperature,
							topK,
							onChangeTopK: setTopK,
							maxNewTokens,
							onChangeMaxNewTokens: setMaxNewTokens,
							generation,
							attention,
							step,
							onGenerate: handleGenerate,
							onRefreshAttention: handleRefreshAttention
						}),
						activeTab === "repository" && /* @__PURE__ */ import_jsx_runtime.jsx(RepositoryView, {
							targetFolder,
							onChangeTargetFolder: setTargetFolder,
							generatedFiles,
							modelName: modelConfig.name,
							parameterCount: modelRef.current.parameterCount,
							step,
							onAuthChanged: handleAuthChanged
						})
					]
				})]
			})
		]
	});
}
// src/main.tsx
import_client.createRoot(document.getElementById("root")).render(/* @__PURE__ */ import_jsx_runtime.jsx(App, {}));
