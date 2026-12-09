'use strict';

const EMPTY_TOPIC_PARTS = [];

class Subscriptions
{
  /**
   * @param {MessageBroker} messageBroker
   */
  constructor(messageBroker)
  {
    /**
     * @private
     * @type {MessageBroker}
     */
    this.messageBroker = messageBroker;

    /**
     * A map without a prototype, so that topic parts like `constructor` or
     * `__proto__` do not match the inherited properties of `Object.prototype`.
     *
     * @private
     * @type {Object.<string, Subscriptions>}
     */
    this.children = Object.create(null);

    /**
     * @private
     * @type {Array.<Subscription>}
     */
    this.subscriptions = [];

    /**
     * @private
     * @type {Array.<Subscription>}
     */
    this.subscriptionsPendingRemoval = [];

    /**
     * @private
     * @type {number}
     */
    this.sendingMessagesCount = 0;

    /**
     * @private
     * @type {function(Subscription)}
     */
    this.removeSubscription = this.removeSubscription.bind(this);
  }

  destroy()
  {
    // Do not set the properties to null: a message callback can destroy this
    // object while sendMessage() still uses it.
    this.removeAll();

    this.messageBroker = null;
  }

  /**
   * @param {string} prefix
   * @param {Object.<string, number>} result
   */
  count(prefix, result)
  {
    if (this.subscriptions.length)
    {
      // A plain assignment of the `__proto__` key sets the prototype instead.
      Object.defineProperty(result, prefix, {
        value: this.subscriptions.length,
        enumerable: true,
        writable: true,
        configurable: true
      });
    }

    const childTopicParts = Object.keys(this.children);
    const l = childTopicParts.length;

    if (!l)
    {
      return;
    }

    if (prefix.length !== 0)
    {
      prefix += Subscriptions.TOKEN.SEPARATOR;
    }

    for (let i = 0; i < l; ++i)
    {
      const childTopicPart = childTopicParts[i];

      this.children[childTopicPart].count(prefix + childTopicPart, result);
    }
  }

  /**
   * @param {Subscription} subscription
   * @throws {Error} If the subscription topic is not valid.
   */
  add(subscription)
  {
    const topicParts = this.splitTopic(subscription.getTopic());

    this.addSubscription(topicParts, subscription);
  }

  /**
   * @param {string} topic
   * @throws {Error} If the subscription topic is not valid.
   */
  remove(topic)
  {
    this.removeSubscriptions(this.splitTopic(topic));
  }

  removeAll()
  {
    const children = this.children;
    const childTopicParts = Object.keys(children);

    for (let i = 0, l = childTopicParts.length; i < l; ++i)
    {
      children[childTopicParts[i]].destroy();
    }

    this.children = Object.create(null);

    this.removeSubscriptions();
  }

  /**
   * @param {string} topic
   * @param {*} message
   * @param {object} meta
   * @throws {Error} If the specified topic is not valid.
   */
  send(topic, message, meta)
  {
    const topicParts = this.splitTopic(topic);

    this.sendMessage(topicParts, topic, message, meta);
  }

  /**
   * @private
   * @param {Array.<string>} topicParts
   * @param {Subscription} subscription
   */
  addSubscription(topicParts, subscription)
  {
    if (topicParts.length === 0)
    {
      this.subscriptions.push(subscription);

      subscription.on('cancel', this.removeSubscription);

      if (this.subscriptions.length === 1)
      {
        this.messageBroker.emit('new topic', subscription.getTopic());
      }

      return;
    }

    const children = this.children;
    const topicPart = topicParts.shift();

    if (typeof children[topicPart] === 'undefined')
    {
      children[topicPart] = new Subscriptions(this.messageBroker);
    }

    children[topicPart].addSubscription(topicParts, subscription);
  }

  /**
   * @private
   * @param {Array.<string>=} topicParts
   */
  removeSubscriptions(topicParts)
  {
    if (typeof topicParts === 'undefined' || topicParts.length === 0)
    {
      const subscriptions = this.subscriptions;

      if (!subscriptions.length)
      {
        return;
      }

      // sendMessage() can still use the old array. All subscriptions in it are
      // cancelled below, so the queued removals are not necessary.
      this.subscriptions = [];
      this.subscriptionsPendingRemoval = [];

      const emptyTopic = subscriptions[0].getTopic();

      for (let i = 0, l = subscriptions.length; i < l; ++i)
      {
        subscriptions[i].cancel();
      }

      this.messageBroker.emit('empty topic', emptyTopic);

      return;
    }

    const topicPart = topicParts.shift();

    if (typeof this.children[topicPart] !== 'undefined')
    {
      this.children[topicPart].removeSubscriptions(topicParts);
    }
  }

  /**
   * @private
   * @param {Array.<string>} topicParts
   * @param {string} topic
   * @param {*} message
   * @param {object} meta
   */
  sendMessage(topicParts, topic, message, meta)
  {
    ++this.sendingMessagesCount;

    // A message callback can throw. The finally block keeps the state correct.
    try
    {
      if (typeof this.children[Subscriptions.TOKEN.ALL] !== 'undefined')
      {
        this.children[Subscriptions.TOKEN.ALL].sendMessage(
          EMPTY_TOPIC_PARTS, topic, message, meta
        );
      }

      if (topicParts.length === 0)
      {
        // A message callback can replace the array (see removeSubscriptions()).
        const subscriptions = this.subscriptions;

        for (let i = 0, l = subscriptions.length; i < l; ++i)
        {
          subscriptions[i].send(topic, message, meta);
        }
      }
      else
      {
        const topicPart = topicParts.shift();

        if (typeof this.children[Subscriptions.TOKEN.ANY] !== 'undefined')
        {
          this.children[Subscriptions.TOKEN.ANY].sendMessage(
            [].concat(topicParts), topic, message, meta
          );
        }

        if (typeof this.children[topicPart] !== 'undefined')
        {
          this.children[topicPart].sendMessage(topicParts, topic, message, meta);
        }
      }
    }
    finally
    {
      --this.sendingMessagesCount;

      this.removePendingSubscriptions();
    }
  }

  /**
   * @private
   * @param {string} topic
   * @returns {Array.<string>}
   * @throws {Error} If the specified topic is not a string or is empty.
   */
  splitTopic(topic)
  {
    if (typeof topic !== 'string')
    {
      throw new Error(
        "Invalid subscription topic: expected a string, got " + typeof topic
      );
    }

    const topicParts = topic
      .split(Subscriptions.TOKEN.SEPARATOR)
      .filter(function(part)
      {
        return part.length !== 0;
      });

    if (topicParts.length === 0)
    {
      throw new Error("Invalid subscription topic: " + topic);
    }

    return topicParts;
  }

  /**
   * @private
   * @param {Subscription} subscription
   */
  removeSubscription(subscription)
  {
    this.messageBroker.emit('cancel', subscription);

    if (this.subscriptions.length === 0)
    {
      return;
    }

    if (this.subscriptions.length === 1 && this.subscriptions[0] === subscription)
    {
      this.subscriptions.length = 0;

      this.messageBroker.emit('empty topic', subscription.getTopic());

      return;
    }

    this.removeOrQueueRemoval(subscription);
  }

  /**
   * @private
   * @param {Subscription} subscription
   */
  removeOrQueueRemoval(subscription)
  {
    const index = this.subscriptions.indexOf(subscription);

    // removeSubscriptions() already removed it.
    if (index === -1)
    {
      return;
    }

    if (this.sendingMessagesCount === 0)
    {
      this.subscriptions.splice(index, 1);
    }
    else
    {
      this.subscriptionsPendingRemoval.push(subscription);
    }
  }

  /**
   * @private
   */
  removePendingSubscriptions()
  {
    const subscriptionsPendingRemoval = this.subscriptionsPendingRemoval;
    const subscriptionsPendingRemovalCount = subscriptionsPendingRemoval.length;

    if (!subscriptionsPendingRemovalCount || this.sendingMessagesCount)
    {
      return;
    }

    const subscriptions = this.subscriptions;

    if (subscriptionsPendingRemovalCount === subscriptions.length)
    {
      const emptyTopic = subscriptions[0].getTopic();

      subscriptionsPendingRemoval.length = 0;
      subscriptions.length = 0;

      this.messageBroker.emit('empty topic', emptyTopic);

      return;
    }

    const indexesToRemove = [];

    for (let i = 0; i < subscriptionsPendingRemovalCount; ++i)
    {
      indexesToRemove.push(subscriptions.indexOf(subscriptionsPendingRemoval[i]));
    }

    indexesToRemove.sort((a, b) => b - a);

    for (let i = 0, l = indexesToRemove.length; i < l; ++i)
    {
      subscriptions.splice(indexesToRemove[i], 1);
    }

    subscriptionsPendingRemoval.length = 0;
  }
}

Subscriptions.TOKEN = {
  SEPARATOR: '.',
  ANY: '*',
  ALL: '**'
};

module.exports = Subscriptions;
