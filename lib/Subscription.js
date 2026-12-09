'use strict';

class Subscription
{
  /**
   * @param {string} id
   * @param {string} topic
   */
  constructor(id, topic)
  {
    /**
     * @private
     * @type {boolean}
     */
    this.cancelled = false;

    /**
     * @private
     * @type {string}
     */
    this.id = id;

    /**
     * @private
     * @type {string}
     */
    this.topic = topic;

    /**
     * @private
     * @type {object|function|null}
     */
    this.messageFilter = null;

    /**
     * @private
     * @type {number}
     */
    this.messageLimit = 0;

    /**
     * @private
     * @type {number}
     */
    this.messageCount = 0;

    /**
     * @private
     * @type {function|null}
     */
    this.doFilter = null;

    /**
     * @private
     * @type {Object.<string, (function|Array.<function>|null)>}
     */
    this.listeners = {
      cancel: null,
      message: null
    };
  }

  /**
   * @param {*} filter
   * @returns {function}
   * @throws {Error} If the implementation was not supplied by the user.
   */
  static compileFilter(filter) // oxlint-disable-line no-unused-vars
  {
    throw new Error("Subscription.compileFilter() is not implemented!");
  }

  /**
   * @returns {object}
   */
  toJSON()
  {
    let filter = this.getFilter();

    if (typeof filter === 'function')
    {
      filter = filter.toString();
    }

    return {
      id: this.getId(),
      topic: this.getTopic(),
      limit: this.getLimit(),
      filter: filter
    };
  }

  /**
   * @returns {*}
   */
  getId()
  {
    return this.id;
  }

  /**
   * @returns {string}
   */
  getTopic()
  {
    return this.topic;
  }

  /**
   * @returns {object|function|null}
   */
  getFilter()
  {
    return this.messageFilter;
  }

  /**
   * @param {object|function} filter
   * @returns {Subscription}
   */
  setFilter(filter)
  {
    this.messageFilter = filter;

    if (typeof filter === 'function')
    {
      this.doFilter = filter;
    }
    else
    {
      this.doFilter = Subscription.compileFilter(filter);

      if (typeof this.doFilter !== 'function')
      {
        throw new Error("Subscription.compileFilter() must return a function.");
      }
    }

    return this;
  }

  /**
   * @returns {number}
   */
  getLimit()
  {
    return this.messageLimit;
  }

  /**
   * @param {number} limit
   * @returns {Subscription}
   * @throws {Error} If the specified limit is less than 1.
   */
  setLimit(limit)
  {
    if (limit < 1)
    {
      throw new Error("Subscription limit must be greater than 0.");
    }

    this.messageLimit = limit;

    return this;
  }

  /**
   * @returns {number}
   */
  getMessageCount()
  {
    return this.messageCount;
  }

  /**
   * @returns {boolean}
   */
  isCancelled()
  {
    return this.cancelled;
  }

  /**
   * @param {string} event
   * @param {function} callback
   * @returns {Subscription}
   * @throws {Error} If the specified event is unknown.
   */
  on(event, callback)
  {
    if (this.cancelled)
    {
      return this;
    }

    const listeners = this.listeners[event];
    const listenersType = typeof listeners;

    if (listenersType === 'undefined')
    {
      throw new Error("Unknown event: " + event);
    }

    if (listenersType === 'function')
    {
      this.listeners[event] = [listeners, callback];
    }
    else if (listeners === null)
    {
      this.listeners[event] = callback;
    }
    else
    {
      this.listeners[event].push(callback);
    }

    return this;
  }

  /**
   * @param {string} event
   * @param {function} callback
   * @returns {Subscription}
   * @throws {Error} If the specified event is unknown.
   */
  off(event, callback)
  {
    if (this.cancelled)
    {
      return this;
    }

    const listeners = this.listeners[event];
    const listenersType = typeof listeners;

    if (listenersType === 'undefined')
    {
      throw new Error("Unknown event: " + event);
    }

    if (listenersType === 'function' && listeners === callback)
    {
      this.listeners[event] = null;
    }
    else if (listenersType === 'object' && listeners !== null)
    {
      let listenerIndex = -1;
      const listenersCount = listeners.length;

      for (let i = 0; i < listenersCount; ++i)
      {
        if (listeners[i] === callback)
        {
          listenerIndex = i;

          break;
        }
      }

      if (listenerIndex !== -1)
      {
        listeners.splice(listenerIndex, 1);

        if (listenersCount === 2)
        {
          this.listeners[event] = listeners[0];
        }
      }
    }

    return this;
  }

  cancel()
  {
    if (this.cancelled)
    {
      return;
    }

    this.cancelled = true;

    this.emit('cancel', this);

    this.listeners.cancel = null;
    this.listeners.message = null;
    this.doFilter = null;
  }

  /**
   * @param {string} topic
   * @param {*} message
   * @param {*} meta
   */
  send(topic, message, meta)
  {
    if (this.cancelled
      || (this.doFilter !== null && !this.doFilter(message, topic, meta, this)))
    {
      return;
    }

    ++this.messageCount;

    this.emit('message', message, topic, meta, this);

    if (this.messageCount === this.messageLimit)
    {
      this.cancel();
    }
  }

  /**
   * @private
   * @param {string} event
   */
  emit(event)
  {
    const listeners = this.listeners[event];

    if (listeners === null)
    {
      return;
    }

    const argCount = arguments.length;

    if (typeof listeners === 'function')
    {
      if (argCount === 5)
      {
        listeners(arguments[1], arguments[2], arguments[3], arguments[4]);
      }
      else
      {
        listeners(arguments[1]);
      }

      return;
    }

    for (let i = 0, l = listeners.length; i < l; ++i)
    {
      if (argCount === 5)
      {
        listeners[i](arguments[1], arguments[2], arguments[3], arguments[4]);
      }
      else
      {
        listeners[i](arguments[1]);
      }
    }
  }
}

module.exports = Subscription;
