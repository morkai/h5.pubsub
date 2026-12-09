/* eslint-disable no-unused-vars, no-empty-function */

'use strict';

module.exports = Broker;

/**
 * @interface
 */
function Broker() {}

Broker.prototype.destroy = function() {};

/**
 * @returns {Sandbox}
 */
Broker.prototype.sandbox = function() {};

/**
 * @param {string} topic
 * @param {*} [message]
 * @param {object} [meta]
 * @throws {Error} If the specified topic is invalid.
 */
Broker.prototype.publish = function(topic, message, meta) {};

/**
 * @param {string} topic
 * @param {function(string, *, object)} [onMessage]
 * @returns {Subscription}
 * @throws {Error} If the specified topic is invalid.
 */
Broker.prototype.subscribe = function(topic, onMessage) {};

/**
 * @param {string} [topic]
 * @returns {Broker}
 * @throws {Error} If the specified topic is invalid.
 */
Broker.prototype.unsubscribe = function(topic) {};
