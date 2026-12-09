'use strict';

/**
 * @implements {Broker}
 */
class Sandbox
{
  /**
   * @param {Broker} broker
   */
  constructor(broker)
  {
    /**
     * @private
     * @type {Broker}
     */
    this.broker = broker;

    /**
     * @private
     * @type {Object.<string, Subscription>}
     */
    this.subscriptions = {};

    /**
     * @private
     * @type {function(Subscription)}
     */
    this.removeSubscription = this.removeSubscription.bind(this);
  }

  destroy()
  {
    const subscriptions = this.subscriptions;

    if (subscriptions !== null)
    {
      Object.keys(subscriptions).forEach(id => subscriptions[id].cancel());
    }

    this.subscriptions = null;
    this.broker = null;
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
   * @returns {Sandbox}
   */
  publish(topic, message, meta)
  {
    this.broker.publish(topic, message, meta);

    return this;
  }

  /**
   * @param {string} topic
   * @param {function(string, *, object)} [onMessage]
   * @returns {Subscription}
   */
  subscribe(topic, onMessage)
  {
    const subscription = this.broker.subscribe(topic, onMessage);

    subscription.on('cancel', this.removeSubscription);

    this.subscriptions[subscription.getId()] = subscription;

    return subscription;
  }

  /**
   * @param {string} [topic]
   * @returns {Sandbox}
   */
  unsubscribe(topic)
  {
    let ids;
    const subscriptions = this.subscriptions;

    if (topic === undefined)
    {
      ids = Object.keys(subscriptions);
    }
    else
    {
      ids = [];

      const subscriptionIds = Object.keys(subscriptions);

      for (let i = 0, l = subscriptionIds.length; i < l; ++i)
      {
        const id = subscriptionIds[i];

        if (subscriptions[id].getTopic() === topic)
        {
          ids.push(id);
        }
      }
    }

    for (let j = 0, m = ids.length; j < m; ++j)
    {
      subscriptions[ids[j]].cancel();
    }

    return this;
  }

  /**
   * @private
   * @param {Subscription} subscription
   */
  removeSubscription(subscription)
  {
    delete this.subscriptions[subscription.getId()];
  }
}

module.exports = Sandbox;
