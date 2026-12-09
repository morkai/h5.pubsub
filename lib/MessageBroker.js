'use strict';

const Subscriptions = require('./Subscriptions');
const Subscription = require('./Subscription');
const Sandbox = require('./Sandbox');

/**
 * @implements {Broker}
 */
class MessageBroker
{
  constructor()
  {
    /**
     * @private
     * @type {Subscriptions}
     */
    this.subscriptions = new Subscriptions(this);

    /**
     * @private
     * @type {number}
     */
    this.nextSubscriptionId = 0;

    /**
     * @type {Object.<string, Array.<function>>}
     */
    this.listeners = {
      'subscribe': [],
      'cancel': [],
      'new topic': [],
      'empty topic': [],
      'message': []
    };
  }

  destroy()
  {
    this.subscriptions.destroy();
    this.subscriptions = null;

    this.listeners = null;
  }

  /**
   * @returns {Sandbox}
   */
  sandbox()
  {
    return new Sandbox(this);
  }

  /**
   * @param {string} topic
   * @param {*} [message]
   * @param {object} [meta]
   * @throws {Error} If the specified topic is invalid.
   */
  publish(topic, message, meta)
  {
    if (typeof meta === 'undefined')
    {
      meta = {};
    }

    this.emit('message', topic, message, meta);

    this.subscriptions.send(topic, message, meta);

    return this;
  }

  /**
   * @param {string} topic
   * @param {function(string, *, object)} [onMessage]
   * @returns {Subscription}
   * @throws {Error} If the specified topic is invalid.
   */
  subscribe(topic, onMessage)
  {
    const subscription = new Subscription(this.getNextSubscriptionId(), topic);

    if (typeof onMessage === 'function')
    {
      subscription.on('message', onMessage);
    }

    this.subscriptions.add(subscription);

    this.emit('subscribe', subscription);

    return subscription;
  }

  /**
   * @param {string} [topic]
   * @returns {MessageBroker}
   * @throws {Error} If the specified topic is invalid.
   */
  unsubscribe(topic)
  {
    if (topic === undefined)
    {
      this.subscriptions.removeAll();
    }
    else
    {
      this.subscriptions.remove(topic);
    }

    return this;
  }

  /**
   * @returns {Object.<string, number>}
   */
  count()
  {
    const result = {};

    if (this.subscriptions === null)
    {
      return result;
    }

    const prefix = '';

    this.subscriptions.count(prefix, result);

    return result;
  }

  /**
   * @param {string} event
   * @param {function} callback
   * @returns {MessageBroker}
   * @throws {Error} If the specified event is unknown.
   */
  on(event, callback)
  {
    const listeners = this.listeners[event];
    const listenersType = typeof listeners;

    if (listenersType === 'undefined')
    {
      throw new Error("Unknown event: " + event);
    }

    listeners.push(callback);

    return this;
  }

  /**
   * @param {string} event
   * @param {function} callback
   * @returns {MessageBroker}
   * @throws {Error} If the specified event is unknown.
   */
  off(event, callback)
  {
    const listeners = this.listeners[event];
    const listenersType = typeof listeners;

    if (listenersType === 'undefined')
    {
      throw new Error("Unknown event: " + event);
    }

    const listenerIndex = listeners.indexOf(callback);

    if (listenerIndex !== -1)
    {
      listeners.splice(listenerIndex, 1);
    }

    return this;
  }

  /**
   * @param {string} event
   * @param {...*} args
   * @returns {MessageBroker}
   * @throws {Error} If the specified event is unknown.
   */
  emit(event, args)
  {
    const listeners = this.listeners[event];
    const listenersType = typeof listeners;

    if (listenersType === 'undefined')
    {
      throw new Error("Unknown event: " + event);
    }

    if (!listeners.length)
    {
      return this;
    }

    const argCount = arguments.length;

    if (argCount > 4)
    {
      args = Array.prototype.slice.call(arguments);
      args.shift();
    }

    for (let i = 0, l = listeners.length; i < l; ++i)
    {
      const listener = listeners[i];

      switch (argCount)
      {
        case 4:
          listener(arguments[1], arguments[2], arguments[3]);
          break;

        case 3:
          listener(arguments[1], arguments[2]);
          break;

        case 2:
          listener(arguments[1]);
          break;

        default:
          listener.apply(null, args);
      }
    }

    return this;
  }

  /**
   * @private
   * @returns {string}
   */
  getNextSubscriptionId()
  {
    return (this.nextSubscriptionId++).toString(36);
  }
}

module.exports = MessageBroker;
