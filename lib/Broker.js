/* eslint-disable no-unused-vars, no-empty-function */

'use strict';

/**
 * @interface
 */
class Broker
{
  destroy() {}

  /**
   * @returns {Sandbox}
   */
  sandbox() {}

  /**
   * @param {string} topic
   * @param {*} [message]
   * @param {object} [meta]
   * @throws {Error} If the specified topic is invalid.
   */
  publish(topic, message, meta) {}

  /**
   * @param {string} topic
   * @param {function(string, *, object)} [onMessage]
   * @returns {Subscription}
   * @throws {Error} If the specified topic is invalid.
   */
  subscribe(topic, onMessage) {}

  /**
   * @param {string} [topic]
   * @returns {Broker}
   * @throws {Error} If the specified topic is invalid.
   */
  unsubscribe(topic) {}
}

module.exports = Broker;
