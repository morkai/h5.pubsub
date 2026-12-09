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
    this.unsubscribe();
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
    const subscriptions = this.subscriptions;

    // Keep the subscriptions, not the IDs: a cancel listener can cancel
    // the next subscription and removeSubscription() then deletes its ID.
    const subscriptionsToCancel = [];
    const ids = Object.keys(subscriptions);

    for (let i = 0, l = ids.length; i < l; ++i)
    {
      const subscription = subscriptions[ids[i]];

      if (topic === undefined || subscription.getTopic() === topic)
      {
        subscriptionsToCancel.push(subscription);
      }
    }

    for (let j = 0, m = subscriptionsToCancel.length; j < m; ++j)
    {
      subscriptionsToCancel[j].cancel();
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
