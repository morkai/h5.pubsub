'use strict';

require('should');

const MessageBroker = require('../lib/MessageBroker');
const Subscription = require('../lib/Subscription');
const Sandbox = require('../lib/Sandbox');

describe("MessageBroker", function()
{
  it("should emit an empty topic event if the last subscription of the specific topic was canceled", function()
  {
    const mb = new MessageBroker();
    let emptyTopicCalls = 0;

    mb.on('empty topic', function() { ++emptyTopicCalls; });

    const sub1 = mb.subscribe('a');
    const sub2 = mb.subscribe('a');

    sub1.cancel();
    sub2.cancel();

    emptyTopicCalls.should.equal(1);
    mb.count().should.eql({});
  });

  it("should emit a cancel event if any added subscription was cancelled", function()
  {
    const mb = new MessageBroker();
    let cancelCalls = 0;

    mb.on('cancel', function() { ++cancelCalls; });

    const sub1 = mb.subscribe('a');
    mb.subscribe('a');

    sub1.cancel();

    cancelCalls.should.equal(1);
    mb.count().should.eql({'a': 1});
  });

  it("should pass the cancelled subscription as a first argument to the cancel event", function()
  {
    const mb = new MessageBroker();
    let actualSubscription = {};

    mb.on('cancel', function(subscription)
    {
      actualSubscription = subscription;
    });

    const expectedSubscription = mb.subscribe('a');

    expectedSubscription.cancel();

    actualSubscription.should.equal(expectedSubscription);
    mb.count().should.eql({});
  });

  describe("subscribe", function()
  {
    it("should allow adding a subscription without a message callback", function()
    {
      const mb = new MessageBroker();

      function subscribe()
      {
        mb.subscribe('a');
      }

      subscribe.should.not.throw();
      mb.count().should.eql({'a': 1});
    });

    it("should add a subscription to the specified topic", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;
      const cb = function() { ++cbCalls; };

      mb.subscribe('a', cb);
      mb.publish('a');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a': 1});
    });

    it("should add a subscription to the specified level 2 topic", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;
      const cb = function() { ++cbCalls; };

      mb.subscribe('a.b', cb);
      mb.publish('a.b');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a.b': 1});
    });

    it("should add a subscription to the specified multi-level topic", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;
      const cb = function() { ++cbCalls; };

      mb.subscribe('a.b.c.d.e.f', cb);
      mb.publish('a.b.c.d.e.f');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a.b.c.d.e.f': 1});
    });

    it("should return an added subscription", function()
    {
      const mb = new MessageBroker();

      const sub = mb.subscribe('a');

      sub.should.an.instanceOf(Subscription);
      mb.count().should.eql({'a': 1});
    });

    it("should emit a new topic event if it is the first subscription to the topic", function()
    {
      const mb = new MessageBroker();
      let newTopicCalls = 0;

      mb.on('new topic', function() { ++newTopicCalls; });

      mb.subscribe('a');
      mb.subscribe('a');

      newTopicCalls.should.equal(1);
      mb.count().should.eql({'a': 2});
    });

    it("should emit a subscribe event for each new subscription", function()
    {
      const mb = new MessageBroker();
      let subscribeCalls = 0;

      mb.on('subscribe', function() { ++subscribeCalls; });

      mb.subscribe('a');
      mb.subscribe('a');

      subscribeCalls.should.equal(2);
      mb.count().should.eql({'a': 2});
    });

    it("should add subscriptions from within callbacks", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('a', function()
      {
        mb.subscribe('b', function() { ++cbCalls; });
      });
      mb.publish('a');
      mb.publish('b');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a': 1, 'b': 1});
    });

    it("should assign different IDs to subscriptions of the same topic", function()
    {
      const mb = new MessageBroker();

      const sub1Id = mb.subscribe('a').getId();
      const sub2Id = mb.subscribe('a').getId();

      sub1Id.should.not.equal(sub2Id);
      mb.count().should.eql({'a': 2});
    });

    it("should assign different IDs to subscriptions of different topics", function()
    {
      const mb = new MessageBroker();

      const sub1Id = mb.subscribe('a').getId();
      const sub2Id = mb.subscribe('b').getId();

      sub1Id.should.not.equal(sub2Id);
      mb.count().should.eql({'a': 1, 'b': 1});
    });

    it("should allow ANY as the only topic part", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('*', function() { ++cbCalls; });
      mb.publish('a');
      mb.publish('b');
      mb.publish('a.b');

      cbCalls.should.equal(2);
      mb.count().should.eql({'*': 1});
    });

    it("should allow ANY as the first topic part", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('*.b', function() { ++cbCalls; });
      mb.publish('a.b');
      mb.publish('b.b');
      mb.publish('a');
      mb.publish('a.a');

      cbCalls.should.equal(2);
      mb.count().should.eql({'*.b': 1});
    });

    it("should allow ANY as the last topic part", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('a.*', function() { ++cbCalls; });
      mb.publish('a.b');
      mb.publish('a.a');
      mb.publish('a');
      mb.publish('a.b.c');

      cbCalls.should.equal(2);
      mb.count().should.eql({'a.*': 1});
    });

    it("should allow ANY as the middle topic part", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('a.*.c', function() { ++cbCalls; });
      mb.publish('a.1.c');
      mb.publish('a.2.c');
      mb.publish('a');
      mb.publish('a.b');

      cbCalls.should.equal(2);
      mb.count().should.eql({'a.*.c': 1});
    });

    it("should allow multiple ANY topic parts", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('*.b.*.c.*', function() { ++cbCalls; });
      mb.publish('1.b.2.c.3');
      mb.publish('2.b.3.c.4');
      mb.publish('a');
      mb.publish('a.b.c.d.e');

      cbCalls.should.equal(2);
      mb.count().should.eql({'*.b.*.c.*': 1});
    });

    it("should allow ALL as the only topic part", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('**', function() { ++cbCalls; });
      mb.publish('a');
      mb.publish('a.b');
      mb.publish('a.b.c');

      cbCalls.should.equal(3);
      mb.count().should.eql({'**': 1});
    });

    it("should allow ALL as the last topic part", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('a.b.**', function() { ++cbCalls; });
      mb.publish('a');
      mb.publish('a.b');
      mb.publish('a.b.c');
      mb.publish('a.b.c.d');

      cbCalls.should.equal(3);
      mb.count().should.eql({'a.b.**': 1});
    });

    it("should throw an Error if the specified topic is invalid", function()
    {
      const mb = new MessageBroker();

      mb.subscribe.bind(mb, '').should.throw();
      mb.subscribe.bind(mb, '.').should.throw();
      mb.subscribe.bind(mb, '..').should.throw();
      mb.count().should.eql({});
    });

    it("should throw an Error if the specified topic is not a string", function()
    {
      const mb = new MessageBroker();

      mb.subscribe.bind(mb, null).should.throw(/^Invalid subscription topic/);
      mb.subscribe.bind(mb, 123).should.throw(/^Invalid subscription topic/);
      mb.subscribe.bind(mb, ['a']).should.throw(/^Invalid subscription topic/);
      mb.subscribe.bind(mb, {toString: 1}).should.throw(/^Invalid subscription topic/);
      mb.count().should.eql({});
    });
  });

  describe("unsubscribe", function()
  {
    it("should do nothing if there are no subscriptions to the specified topic", function()
    {
      const mb = new MessageBroker();

      mb.unsubscribe('a');
      mb.count().should.eql({});
    });

    it("should remove the single subscription matching the specified topic", function()
    {
      const mb = new MessageBroker();
      let actualSub = {};

      mb.on('cancel', function(sub) { actualSub = sub; });

      const expectedSub = mb.subscribe('a');
      mb.unsubscribe('a');

      actualSub.should.equal(expectedSub);
      mb.count().should.eql({});
    });

    it("should remove all subscriptions matching the specified topic", function()
    {
      const mb = new MessageBroker();
      const expectedSubs = [];
      const actualSubs = [];

      mb.on('cancel', function(sub) { actualSubs.push(sub); });

      expectedSubs.push(
        mb.subscribe('a'),
        mb.subscribe('a'),
        mb.subscribe('a')
      );
      mb.unsubscribe('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({});
    });

    it("should only remove subscriptions matching the specified topic", function()
    {
      const mb = new MessageBroker();
      const expectedSubs = [];
      const actualSubs = [];

      mb.on('cancel', function(sub) { actualSubs.push(sub); });

      expectedSubs.push(mb.subscribe('a'));
      expectedSubs.push(mb.subscribe('a'));
      mb.subscribe('b');
      mb.subscribe('c');
      mb.unsubscribe('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'b': 1, 'c': 1});
    });

    it("should remove subscriptions with multi-level topics", function()
    {
      const mb = new MessageBroker();
      const expectedSubs = [];
      const actualSubs = [];

      mb.on('cancel', function(sub) { actualSubs.push(sub); });

      expectedSubs.push(mb.subscribe('a.b'));
      expectedSubs.push(mb.subscribe('a.b'));
      expectedSubs.push(mb.subscribe('a.b.c'));
      mb.subscribe('b.c');
      mb.subscribe('c.d.e');
      mb.unsubscribe('a.b');
      mb.unsubscribe('a.b.c');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'b.c': 1, 'c.d.e': 1});
    });

    it("should return self", function()
    {
      const mb = new MessageBroker();

      mb.unsubscribe('a').should.equal(mb);
      mb.count().should.eql({});
    });

    it("should throw an Error if the specified topic is invalid", function()
    {
      const mb = new MessageBroker();

      mb.unsubscribe.bind(mb, '').should.throw();
      mb.unsubscribe.bind(mb, '.').should.throw();
      mb.unsubscribe.bind(mb, '..').should.throw();
      mb.count().should.eql({});
    });

    it("should throw an Error if the specified topic is not a string", function()
    {
      const mb = new MessageBroker();

      mb.unsubscribe.bind(mb, null).should.throw(/^Invalid subscription topic/);
      mb.unsubscribe.bind(mb, 123).should.throw(/^Invalid subscription topic/);
      mb.count().should.eql({});
    });

    it("should allow new subscriptions and messages after all subscriptions were removed", function()
    {
      const mb = new MessageBroker();
      const calls = [];

      mb.subscribe('a');
      mb.unsubscribe();

      const sub1 = mb.subscribe('a', function() { calls.push(1); sub1.cancel(); });
      mb.subscribe('a', function() { calls.push(2); });
      mb.publish('a');
      mb.publish('a');

      calls.should.eql([1, 2, 2]);
      mb.count().should.eql({'a': 1});
    });
  });

  describe("publish", function()
  {
    it("should return self", function()
    {
      const mb = new MessageBroker();

      mb.publish('a').should.equal(mb);
      mb.count().should.eql({});
    });

    it("should invoke a callback for a single subscription matching the specified topic", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('a', function() { ++cbCalls; });
      mb.publish('a');

      cbCalls.should.equal(1);
      mb.count().should.eql({'a': 1});
    });

    it("should invoke callbacks for multiple subscriptions matching the specified topic", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;
      const cb = function() { ++cbCalls; };

      mb.subscribe('a', cb);
      mb.subscribe('a', cb);
      mb.subscribe('a', cb);
      mb.publish('a');

      cbCalls.should.equal(3);
      mb.count().should.eql({'a': 3});
    });

    it("should pass the specified message to a callback as the first argument", function()
    {
      const mb = new MessageBroker();
      const expectedMessage = {expected: 'message'};
      let actualMessage = {actual: 'message'};

      mb.subscribe('a', function(message)
      {
        actualMessage = message;
      });
      mb.publish('a', expectedMessage);

      actualMessage.should.equal(expectedMessage);
      mb.count().should.eql({'a': 1});
    });

    it("should pass the specified topic to a callback as the second argument", function()
    {
      const mb = new MessageBroker();
      const expectedTopic = 'foo';
      let actualTopic = '';

      mb.subscribe(expectedTopic, function(_, topic)
      {
        actualTopic = topic;
      });
      mb.publish(expectedTopic);

      actualTopic.should.equal(expectedTopic);
      mb.count().should.eql({'foo': 1});
    });

    it("should pass a meta object to a callback as the third argument", function()
    {
      const mb = new MessageBroker();
      const expectedMeta = {foo: 'bar'};
      let actualMeta = {};

      mb.subscribe('a', function(message, topic, meta)
      {
        actualMeta = meta;
      });
      mb.publish('a', null, expectedMeta);

      actualMeta.should.equal(expectedMeta);
      mb.count().should.eql({'a': 1});
    });

    it("should pass a subscription to a callback as the fourth argument", function()
    {
      const mb = new MessageBroker();
      let actualSubscription = {};

      const expectedSubscription = mb.subscribe('a', function(message, topic, meta, subscription)
      {
        actualSubscription = subscription;
      });
      mb.publish('a');

      actualSubscription.should.equal(expectedSubscription);
      mb.count().should.eql({'a': 1});
    });

    it("should emit a message event with the same arguments", function()
    {
      const mb = new MessageBroker();
      const expectedTopic = 'EXPECTED_TOPIC';
      const expectedMessage = {expected: 'message'};
      const expectedMeta = {expected: 'meta'};
      let actualTopic = 'ACTUAL_TOPIC';
      let actualMessage = {actual: 'message'};
      let actualMeta = {actual: 'meta'};

      mb.on('message', function(topic, message, meta)
      {
        actualTopic = topic;
        actualMessage = message;
        actualMeta = meta;
      });
      mb.publish(expectedTopic, expectedMessage, expectedMeta);

      actualTopic.should.equal(expectedTopic);
      actualMessage.should.equal(expectedMessage);
      actualMeta.should.equal(expectedMeta);
      mb.count().should.eql({});
    });

    it("should emit a message event for each published message", function()
    {
      const mb = new MessageBroker();
      let messageCalls = 0;

      mb.on('message', function() { ++messageCalls; });
      mb.publish('a');
      mb.publish('a');
      mb.publish('b');
      mb.publish('c');

      messageCalls.should.equal(4);
      mb.count().should.eql({});
    });
    
    it("should invoke a callback matching the subscription's filter", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('a')
        .setFilter(function(message)
        {
          return typeof message === 'object'
            && message !== null
            && message.hello === 'world';
        })
        .on('message', function() { ++cbCalls; });

      mb.publish('a', {hello: 'world'});

      cbCalls.should.equal(1);
      mb.count().should.eql({'a': 1});
    });

    it("should not invoke a callback not matching the subscription's filter", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('a')
        .setFilter(function(message)
        {
          return typeof message === 'object'
            && message !== null
            && message.hello === 'NOPE';
        })
        .on('message', function() { ++cbCalls; });

      mb.publish('a', {hello: 'world'});

      cbCalls.should.equal(0);
      mb.count().should.eql({'a': 1});
    });

    it("should invoke a callback only the limited amount of times", function()
    {
      const mb = new MessageBroker();
      let cbCalls = 0;

      mb.subscribe('a')
        .setLimit(2)
        .on('message', function() { ++cbCalls; });

      mb.publish('a');
      mb.publish('a');
      mb.publish('a');

      cbCalls.should.equal(2);
      mb.count().should.eql({});
    });

    it("should emit a cancel event after a subscription reached its message limit", function()
    {
      const mb = new MessageBroker();
      let cancelCalls = 0;

      mb.on('cancel', function() { ++cancelCalls; });
      mb.subscribe('a').setLimit(1);
      mb.publish('a');

      cancelCalls.should.equal(1);
      mb.count().should.eql({});
    });

    it("should emit a cancel event with the cancelled subscription as the first argument after it has reached its message limit", function()
    {
      const mb = new MessageBroker();
      let actualSubscription = {};

      mb.on('cancel', function(subscription)
      {
        actualSubscription = subscription;
      });

      const expectedSubscription = mb.subscribe('a').setLimit(1);

      mb.publish('a');

      actualSubscription.should.equal(expectedSubscription);
      mb.count().should.eql({});
    });

    it("should immediately publish from within a callback", function()
    {
      const mb = new MessageBroker();
      const actualCalls = [];
      const expectedCalls = ['before', 'inner', 'after'];

      mb.subscribe('inner', function()
      {
        actualCalls.push('inner');
      });
      mb.subscribe('a', function()
      {
        actualCalls.push('before');
        mb.publish('inner');
        actualCalls.push('after');
      });
      mb.publish('a');

      actualCalls.should.eql(expectedCalls);
      mb.count().should.eql({'inner': 1, 'a': 1});
    });

    it("should not invoke callback of the only subscription cancelled during sending of a message", function()
    {
      const mb = new MessageBroker();
      let calls = 0;

      const sub1 = mb.subscribe('a', function()
      {
        ++calls;

        sub1.cancel();
      });

      mb.publish('a');
      mb.publish('a');

      calls.should.equal(1);
      mb.count().should.eql({});
    });

    it("should invoke callback of the only remaining subscription not cancelled during sending of a message", function()
    {
      const mb = new MessageBroker();
      const actualSubs = [];

      const sub1 = mb.subscribe('a', function(message, topic, meta, sub)
      {
        actualSubs.push(sub);

        sub1.cancel();
      });
      const sub2 = mb.subscribe('a', function(message, topic, meta, sub)
      {
        actualSubs.push(sub);
      });

      const expectedSubs = [sub1, sub2, sub2];

      mb.publish('a');
      mb.publish('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'a': 1});
    });

    it("should not invoke callbacks of multiple subscriptions cancelled during sending of a message", function()
    {
      const mb = new MessageBroker();
      const actualSubs = [];

      const sub1 = mb.subscribe('a', function(message, topic, meta, sub)
      {
        actualSubs.push(sub);

        sub2.cancel();
        sub4.cancel();
      });

      function addSub(message, topic, meta, sub)
      {
        actualSubs.push(sub);
      }

      const sub2 = mb.subscribe('a', addSub);
      const sub3 = mb.subscribe('a', addSub);
      const sub4 = mb.subscribe('a', addSub);
      const sub5 = mb.subscribe('a', addSub);

      const expectedSubs = [sub1, sub3, sub5];

      mb.publish('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'a': 3});
    });

    it("should not invoke callbacks of multiple subscriptions cancelled during sending of a message in reverse order", function()
    {
      const mb = new MessageBroker();
      const actualSubs = [];

      const sub1 = mb.subscribe('a', function(message, topic, meta, sub)
      {
        actualSubs.push(sub);

        sub4.cancel();
        sub2.cancel();
      });

      function addSub(message, topic, meta, sub)
      {
        actualSubs.push(sub);
      }

      const sub2 = mb.subscribe('a', addSub);
      const sub3 = mb.subscribe('a', addSub);
      const sub4 = mb.subscribe('a', addSub);
      const sub5 = mb.subscribe('a', addSub);

      const expectedSubs = [sub1, sub3, sub5];

      mb.publish('a');

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({'a': 3});
    });

    it("should throw an Error if the specified topic is invalid", function()
    {
      const mb = new MessageBroker();

      mb.publish.bind(mb, '').should.throw();
      mb.publish.bind(mb, '.').should.throw();
      mb.publish.bind(mb, '..').should.throw();
      mb.count().should.eql({});
    });

    it("should throw an Error if the specified topic is not a string", function()
    {
      const mb = new MessageBroker();

      mb.publish.bind(mb, undefined).should.throw(/^Invalid subscription topic/);
      mb.publish.bind(mb, 123).should.throw(/^Invalid subscription topic/);
      mb.count().should.eql({});
    });

    it("should set the meta parameter to an empty object if it was not specified", function()
    {
      const mb = new MessageBroker();

      mb.on('message', function(message, topic, meta)
      {
        meta.should.eql({});
      });
      mb.subscribe('a', function(message, topic, meta)
      {
        meta.should.eql({});
      });
      mb.publish('a');
      mb.count().should.eql({'a': 1});
    });
  });

  describe("count", function()
  {
    function subscribeToTopics(mb, topicToCountMap)
    {
      Object.keys(topicToCountMap).forEach(function(topic)
      {
        const count = topicToCountMap[topic];

        for (let i = 0; i < count; ++i)
        {
          mb.subscribe(topic);
        }
      });
    }

    it("should return an empty object if there are no subscriptions", function()
    {
      const mb = new MessageBroker();

      mb.count().should.eql({});
    });

    it("should return an object with topic as a key and 1 as a value if there is only one subscription", function()
    {
      const mb = new MessageBroker();
      const expectedCount = {
        'a': 1
      };

      subscribeToTopics(mb, expectedCount);

      const actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should return an object with topic as a key and number of subscriptions to that topic as a value", function()
    {
      const mb = new MessageBroker();
      const expectedCount = {
        'a': 3
      };

      subscribeToTopics(mb, expectedCount);

      const actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should return an object with topics as keys and number of subscriptions to these topics as values", function()
    {
      const mb = new MessageBroker();
      const expectedCount = {
        'a': 1,
        'b': 2,
        'c': 1
      };

      subscribeToTopics(mb, expectedCount);

      const actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should support nested subscriptions", function()
    {
      const mb = new MessageBroker();
      const expectedCount = {
        'a.b': 1,
        'a.b.c': 2,
        'z.x.y': 1
      };

      subscribeToTopics(mb, expectedCount);

      const actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should support subscriptions with ANY topic part", function()
    {
      const mb = new MessageBroker();
      const expectedCount = {
        '*': 1,
        'a.*.c': 2,
        'z.*.*': 1
      };

      subscribeToTopics(mb, expectedCount);

      const actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should support subscriptions with ALL topic part", function()
    {
      const mb = new MessageBroker();
      const expectedCount = {
        '**': 1,
        'a.**': 2,
        'z.y.**': 1
      };

      subscribeToTopics(mb, expectedCount);

      const actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });

    it("should support subscriptions with mixed topic parts", function()
    {
      const mb = new MessageBroker();
      const expectedCount = {
        '**': 1,
        'a': 2,
        'a.**': 2,
        'a.b.c': 3,
        'z.y.**': 1,
        'f.o.*.bar.**': 1
      };

      subscribeToTopics(mb, expectedCount);

      const actualCount = mb.count();

      actualCount.should.eql(expectedCount);
    });
  });

  describe("sandbox", function()
  {
    it("should return an instance of Sandbox bound to the creating MessageBroker", function()
    {
      const mb = new MessageBroker();
      const sb = mb.sandbox();
      let messageCalls = 0;

      sb.should.an.instanceOf(Sandbox);

      mb.on('message', function() { ++messageCalls; });
      sb.publish('hello', 'world!');

      messageCalls.should.equal(1);
    });
  });

  describe("destroy", function()
  {
    it("should cancel all subscriptions", function()
    {
      const mb = new MessageBroker();
      const expectedSubs = [];
      const actualSubs = [];

      mb.on('cancel', function(sub) { actualSubs.push(sub); });

      expectedSubs.push(
        mb.subscribe('a'),
        mb.subscribe('b'),
        mb.subscribe('c')
      );

      mb.destroy();

      actualSubs.should.eql(expectedSubs);
      mb.count().should.eql({});
    });

    it("should emit empty topic for each distinct subscribed topic", function()
    {
      const mb = new MessageBroker();
      const expectedTopics = ['a', 'b', 'c'];
      const actualTopics = [];

      mb.on('empty topic', function(topic) { actualTopics.push(topic); });

      mb.subscribe('a');
      mb.subscribe('b');
      mb.subscribe('c');

      mb.destroy();

      expectedTopics.should.eql(actualTopics);
      mb.count().should.eql({});
    });

    it("should not throw if the broker was already destroyed", function()
    {
      const mb = new MessageBroker();

      mb.subscribe('a');
      mb.destroy();

      mb.destroy.bind(mb).should.not.throw();
    });

    it("should not throw if a cancel listener subscribes", function()
    {
      const mb = new MessageBroker();

      mb.subscribe('a').on('cancel', function() { mb.subscribe('a'); });
      mb.subscribe('b').on('cancel', function() { mb.subscribe('c'); });

      mb.destroy.bind(mb).should.not.throw();
    });

    it("should allow a message listener to destroy the broker", function()
    {
      const mb = new MessageBroker();
      let hits = 0;

      mb.on('message', function() { mb.destroy(); });
      mb.subscribe('a', function() { ++hits; });
      mb.publish('a');

      hits.should.equal(0);
      mb.count().should.eql({});
    });

    it("should allow a new topic listener to destroy the broker", function()
    {
      const mb = new MessageBroker();

      mb.on('new topic', function() { mb.destroy(); });

      mb.subscribe.bind(mb, 'a').should.not.throw();
    });
  });

  describe("after destroy", function()
  {
    function newDestroyedBroker()
    {
      const mb = new MessageBroker();

      mb.on('message', function() {});
      mb.subscribe('a');
      mb.destroy();

      return mb;
    }

    it("publish should not throw", function()
    {
      const mb = newDestroyedBroker();

      mb.publish.bind(mb, 'a', 'b', {}).should.not.throw();
    });

    it("subscribe should not throw", function()
    {
      const mb = newDestroyedBroker();

      mb.subscribe.bind(mb, 'a', function() {}).should.not.throw();
    });

    it("unsubscribe should not throw", function()
    {
      const mb = newDestroyedBroker();

      mb.unsubscribe.bind(mb, 'a').should.not.throw();
      mb.unsubscribe.bind(mb).should.not.throw();
    });

    it("on, off and emit should not throw", function()
    {
      const mb = newDestroyedBroker();

      function listener() {}

      mb.on.bind(mb, 'message', listener).should.not.throw();
      mb.off.bind(mb, 'message', listener).should.not.throw();
      mb.emit.bind(mb, 'message', 'a', 'b', {}).should.not.throw();
    });

    it("count should not throw", function()
    {
      const mb = newDestroyedBroker();

      mb.count.bind(mb).should.not.throw();
    });

    it("sandbox should not throw", function()
    {
      const mb = newDestroyedBroker();

      (function()
      {
        const sb = mb.sandbox();

        sb.subscribe('a');
        sb.publish('a');
        sb.unsubscribe('a');
        sb.destroy();
      }).should.not.throw();
    });
  });

  describe("on", function()
  {
    it("should add the specified callback to the specified event", function()
    {
      const mb = new MessageBroker();
      const expectedEmittedEvents = ['subscribe', 'cancel', 'new topic', 'empty topic', 'message'];
      const actualEmittedEvents = [];

      expectedEmittedEvents.forEach(function(eventName)
      {
        mb.on(eventName, function()
        {
          actualEmittedEvents.push(eventName);
        });

        mb.emit(eventName);
      });

      actualEmittedEvents.should.eql(expectedEmittedEvents);
    });

    it("should allow multiple callbacks to the same event", function()
    {
      const mb = new MessageBroker();
      let calls = 0;

      mb.on('message', function() { ++calls; });
      mb.on('message', function() { ++calls; });
      mb.on('message', function() { ++calls; });

      mb.emit('message');

      calls.should.equal(3);
    });

    it("should throw an Error if the specified event name is invalid", function()
    {
      const mb = new MessageBroker();

      mb.on.bind(mb, 'hopefully an unknown event', function() {}).should.throw();
    });

    it("should return self", function()
    {
      const mb = new MessageBroker();

      mb.on('message', function() {}).should.equal(mb);
    });
  });

  describe("off", function()
  {
    it("should do nothing if no callbacks were added for the specified event", function()
    {
      const mb = new MessageBroker();

      mb.off('message', function() {});
    });

    it("should do nothing if the specified callback does not match the one added for the specified event", function()
    {
      const mb = new MessageBroker();
      let calls = 0;

      mb.on('message', function() { ++calls; });
      mb.off('message', function() {});
      mb.emit('message');

      calls.should.equal(1);
    });

    it("should remove the matching event and callback", function()
    {
      const mb = new MessageBroker();
      let calls = 0;
      const cb = function() { ++calls; };

      mb.on('message', cb);
      mb.off('message', cb);
      mb.emit('message');

      calls.should.equal(0);
    });

    it("should not remove not matching event and callback", function()
    {
      const mb = new MessageBroker();
      let calls1 = 0;
      let calls2 = 0;
      const cb1 = function() { ++calls1; };
      const cb2 = function() { ++calls2; };

      mb.on('message', cb1);
      mb.on('message', cb2);
      mb.off('message', cb1);
      mb.emit('message');

      calls1.should.equal(0);
      calls2.should.equal(1);
    });

    it("should throw an Error if the specified event name is invalid", function()
    {
      const mb = new MessageBroker();

      mb.off.bind(mb, 'hopefully an unknown event', function() {}).should.throw();
    });

    it("should return self", function()
    {
      const mb = new MessageBroker();

      mb.off('message', function() {}).should.equal(mb);
    });
  });

  describe("emit", function()
  {
    it("should do nothing if there are no callbacks added for the specified event", function()
    {
      const mb = new MessageBroker();

      mb.emit('message');
    });

    it("should invoke callbacks added for the specified event", function()
    {
      const mb = new MessageBroker();
      let calls = 0;
      const cb = function() { ++calls; };

      mb.on('message', cb);
      mb.on('message', cb);
      mb.emit('message');

      calls.should.equal(2);
    });

    it("should pass the additional arguments to the callback", function()
    {
      const mb = new MessageBroker();
      let expectedArgs = [];
      let actualArgs = [];

      mb.on('message', function()
      {
        actualArgs = Array.prototype.slice.call(arguments);
      });

      function emitMessageEvent(args)
      {
        expectedArgs = args;

        mb.emit.apply(mb, [].concat('message', args));
      }

      emitMessageEvent([1]);
      actualArgs.should.eql(expectedArgs);

      emitMessageEvent([1, 2]);
      actualArgs.should.eql(expectedArgs);

      emitMessageEvent([1, 2, 3]);
      actualArgs.should.eql(expectedArgs);

      emitMessageEvent([1, 2, 3, 4]);
      actualArgs.should.eql(expectedArgs);

      emitMessageEvent([1, 2, 3, 4, 5]);
      actualArgs.should.eql(expectedArgs);
    });

    it("should pass the additional arguments to all callbacks", function()
    {
      const mb = new MessageBroker();
      const expectedArgs = [];
      const actualArgs = [];

      function pushActualArgs()
      {
        actualArgs.push(Array.prototype.slice.call(arguments));
      }

      mb.on('message', pushActualArgs);
      mb.on('message', pushActualArgs);

      function emitMessageEvent(args)
      {
        expectedArgs.push(args);
        expectedArgs.push(args);

        mb.emit.apply(mb, [].concat('message', args));
      }

      emitMessageEvent([1]);
      emitMessageEvent([1, 2]);
      emitMessageEvent([1, 2, 3]);
      emitMessageEvent([1, 2, 3, 4]);
      emitMessageEvent([1, 2, 3, 4, 5]);

      actualArgs.should.eql(expectedArgs);
    });

    it("should throw an Error if the specified event name is invalid", function()
    {
      const mb = new MessageBroker();

      mb.emit.bind(mb, 'hopefully an unknown event').should.throw();
    });

    it("should return self", function()
    {
      const mb = new MessageBroker();

      mb.emit('message').should.equal(mb);
    });
  });

  describe("cancellation", function()
  {
    it("should clean chosen subscriptions", function()
    {
      const mb = new MessageBroker();
      const calls = [];
      let s4;

      const s1 = mb.subscribe('a', function()
      {
        calls.push(1);
        s2.cancel();

        if (!s4)
        {
          s4 = mb.subscribe('a', function() { calls.push(4); });
        }
      });
      const s2 = mb.subscribe('a', function() { calls.push(2); });
      const s3 = mb.subscribe('a', function()
      {
        calls.push(3);
        s1.cancel();
        s3.cancel();
      });

      mb.publish('a');
      mb.publish('a');
      mb.publish('a');

      calls.should.be.eql([1, 3, 4, 4]);
      mb.count().should.be.eql({a: 1});
    });

    it("should clean all subscriptions", function()
    {
      const mb = new MessageBroker();
      const calls = [];
      let s4;

      const s1 = mb.subscribe('a', function()
      {
        calls.push(1);
        s2.cancel();

        if (!s4)
        {
          s4 = mb.subscribe('a', function() { calls.push(4); });
        }
      });
      const s2 = mb.subscribe('a', function() { calls.push(2); });
      const s3 = mb.subscribe('a', function()
      {
        calls.push(3);
        s4.cancel();
        s1.cancel();
        s3.cancel();
      });

      mb.publish('a');
      mb.publish('a');
      mb.publish('a');

      calls.should.be.eql([1, 3]);
      mb.count().should.be.eql({});
    });

    it("should clean the single cancelled subscription", function()
    {
      const mb = new MessageBroker();
      const calls = [];

      const s1 = mb.subscribe('a', function()
      {
        calls.push(1);
        s1.cancel();
      });
      mb.subscribe('a', function() { calls.push(2); });

      mb.publish('a');
      mb.publish('a');
      mb.publish('a');

      calls.should.be.eql([1, 2, 2, 2]);
      mb.count().should.be.eql({a: 1});
    });

    it("should allow a callback to unsubscribe from its own topic", function()
    {
      const mb = new MessageBroker();
      const calls = [];
      const emptyTopics = [];

      mb.on('empty topic', function(topic) { emptyTopics.push(topic); });

      mb.subscribe('a', function() { calls.push(1); mb.unsubscribe('a'); });
      mb.subscribe('a', function() { calls.push(2); });
      mb.subscribe('a.b', function() { calls.push(3); mb.unsubscribe('a.b'); });
      mb.subscribe('a.b', function() { calls.push(4); });
      mb.subscribe('a.b', function() { calls.push(5); });

      mb.publish('a');
      mb.publish('a.b');
      mb.publish('a');
      mb.publish('a.b');

      calls.should.be.eql([1, 3]);
      emptyTopics.should.be.eql(['a', 'a.b']);
      mb.count().should.be.eql({});
    });

    it("should allow a callback to remove all subscriptions", function()
    {
      const mb = new MessageBroker();
      const calls = [];

      mb.subscribe('a', function() { calls.push(1); mb.unsubscribe(); });
      mb.subscribe('a', function() { calls.push(2); });
      mb.subscribe('**', function() { calls.push(3); });

      mb.publish('a');

      calls.should.be.eql([3, 1]);
      mb.count().should.be.eql({});

      mb.subscribe('a', function() { calls.push(4); });
      mb.publish('a');

      calls.should.be.eql([3, 1, 4]);
      mb.count().should.be.eql({a: 1});
    });

    it("should allow a callback to destroy the broker", function()
    {
      const mb1 = new MessageBroker();
      const mb2 = new MessageBroker();
      const calls = [];

      mb1.subscribe('a', function() { calls.push(1); mb1.destroy(); });
      mb1.subscribe('a', function() { calls.push(2); });
      mb1.publish('a');

      mb2.subscribe('**', function() { calls.push(3); mb2.destroy(); });
      mb2.subscribe('a', function() { calls.push(4); });
      mb2.publish('a');

      calls.should.be.eql([1, 3]);
      mb1.count().should.be.eql({});
      mb2.count().should.be.eql({});
    });

    it("should keep a subscription that a callback adds after it unsubscribed from its own topic", function()
    {
      const mb = new MessageBroker();
      const calls = [];

      mb.subscribe('a', function()
      {
        calls.push(1);
        s2.cancel();
        mb.unsubscribe('a');
        mb.subscribe('a', function() { calls.push(4); });
      });
      const s2 = mb.subscribe('a', function() { calls.push(2); });
      mb.subscribe('a', function() { calls.push(3); });

      mb.publish('a');
      mb.publish('a');

      calls.should.be.eql([1, 4]);
      mb.count().should.be.eql({a: 1});
    });

    it("should keep a subscription that a cancel listener adds during unsubscribe", function()
    {
      const mb = new MessageBroker();
      const calls = [];
      let added = false;

      mb.on('cancel', function()
      {
        if (!added)
        {
          added = true;
          mb.subscribe('a', function() { calls.push(3); });
        }
      });

      mb.subscribe('a', function() { calls.push(1); });
      mb.subscribe('a', function() { calls.push(2); });
      mb.unsubscribe('a');
      mb.publish('a');

      calls.should.be.eql([3]);
      mb.count().should.be.eql({a: 1});
    });

    it("should rethrow an Error from a callback and not send the message to the next subscriptions", function()
    {
      const mb = new MessageBroker();
      const calls = [];

      mb.subscribe('a', function() { calls.push(1); throw new Error('TEST'); });
      mb.subscribe('a', function() { calls.push(2); });

      mb.publish.bind(mb, 'a').should.throw('TEST');

      calls.should.be.eql([1]);
      mb.count().should.be.eql({a: 2});
    });

    it("should remove cancelled subscriptions after a callback threw an Error", function()
    {
      const mb = new MessageBroker();
      const emptyTopics = [];

      mb.on('empty topic', function(topic) { emptyTopics.push(topic); });

      const s1 = mb.subscribe('a', function() { s2.cancel(); throw new Error('TEST'); });
      const s2 = mb.subscribe('a');
      const s3 = mb.subscribe('a');
      const s4 = mb.subscribe('a.b', function() { throw new Error('TEST'); });

      mb.publish.bind(mb, 'a').should.throw('TEST');
      mb.count().should.be.eql({'a': 2, 'a.b': 1});

      mb.publish.bind(mb, 'a.b').should.throw('TEST');

      s1.cancel();
      s3.cancel();
      s4.cancel();

      mb.count().should.be.eql({});
      emptyTopics.should.be.eql(['a', 'a.b']);
    });

    it("should emit an empty topic event if all subscriptions were cancelled during sending of a message", function()
    {
      const mb = new MessageBroker();
      const events = [];

      mb.on('new topic', function(topic) { events.push('new ' + topic); });
      mb.on('empty topic', function(topic) { events.push('empty ' + topic); });

      const s1 = mb.subscribe('a', function() { s1.cancel(); s2.cancel(); });
      const s2 = mb.subscribe('a');
      mb.publish('a');
      mb.subscribe('a');

      events.should.be.eql(['new a', 'empty a', 'new a']);
      mb.count().should.be.eql({a: 1});
    });

    it("should not emit an empty topic event if only some subscriptions were cancelled during sending of a message", function()
    {
      const mb = new MessageBroker();
      const emptyTopics = [];

      mb.on('empty topic', function(topic) { emptyTopics.push(topic); });

      const s1 = mb.subscribe('a', function() { s1.cancel(); s2.cancel(); });
      const s2 = mb.subscribe('a');
      mb.subscribe('a');
      mb.publish('a');

      emptyTopics.should.be.eql([]);
      mb.count().should.be.eql({a: 1});
    });
  });

  describe("topic parts that are Object.prototype property names", function()
  {
    const TOPICS = [
      'constructor',
      '__proto__',
      'toString',
      'valueOf',
      'hasOwnProperty',
      'a.hasOwnProperty.b',
      'a.b.valueOf',
      '__proto__.constructor.toString'
    ];

    function createCount(topics)
    {
      // JSON.parse() creates an own `__proto__` property.
      const pairs = topics.map(function(topic) { return JSON.stringify(topic) + ':1'; });

      return JSON.parse('{' + pairs.join(',') + '}');
    }

    it("should send messages to subscriptions of these topics", function()
    {
      const mb = new MessageBroker();

      TOPICS.forEach(function(topic)
      {
        const calls = [];

        mb.subscribe(topic, function(message, actualTopic) { calls.push([message, actualTopic]); });
        mb.publish(topic, 'hello');

        calls.should.eql([['hello', topic]], topic);
      });
    });

    it("should not send messages to subscriptions of other topics", function()
    {
      const mb = new MessageBroker();
      let calls = 0;

      mb.subscribe('a', function() { ++calls; });
      mb.subscribe('constructor', function() { ++calls; });
      mb.subscribe('__proto__.b', function() { ++calls; });

      mb.publish('toString');
      mb.publish('a.constructor');
      mb.publish('constructor.a');
      mb.publish('__proto__');
      mb.publish('a.__proto__.b');

      calls.should.equal(0);
    });

    it("should do nothing if messages are published to these topics without subscriptions", function()
    {
      const mb = new MessageBroker();

      TOPICS.forEach(function(topic) { mb.publish(topic); });

      mb.count().should.eql({});
    });

    it("should send messages to ANY and ALL subscriptions", function()
    {
      const mb = new MessageBroker();
      const calls = {};

      ['*', '**', 'a.*', 'a.**', '*.constructor'].forEach(function(topic)
      {
        calls[topic] = [];

        mb.subscribe(topic, function(message, actualTopic) { calls[topic].push(actualTopic); });
      });

      mb.publish('constructor');
      mb.publish('a.__proto__');
      mb.publish('a.b.toString');
      mb.publish('x.constructor');

      calls.should.eql({
        '*': ['constructor'],
        '**': ['constructor', 'a.__proto__', 'a.b.toString', 'x.constructor'],
        'a.*': ['a.__proto__'],
        'a.**': ['a.__proto__', 'a.b.toString'],
        '*.constructor': ['x.constructor']
      });
    });

    it("should remove subscriptions of these topics", function()
    {
      const mb = new MessageBroker();
      let cancelCalls = 0;

      mb.on('cancel', function() { ++cancelCalls; });

      TOPICS.forEach(function(topic) { mb.subscribe(topic); });
      TOPICS.forEach(function(topic) { mb.unsubscribe(topic); });

      cancelCalls.should.equal(TOPICS.length);
      mb.count().should.eql({});
    });

    it("should do nothing if there are no subscriptions to these topics", function()
    {
      const mb = new MessageBroker();

      mb.subscribe('a');

      TOPICS.forEach(function(topic) { mb.unsubscribe(topic); });

      mb.count().should.eql({'a': 1});
    });

    it("should count subscriptions of these topics", function()
    {
      const mb = new MessageBroker();

      TOPICS.forEach(function(topic) { mb.subscribe(topic); });

      const actualCount = mb.count();

      Object.keys(actualCount).sort().should.eql(TOPICS.slice().sort());
      actualCount.should.eql(createCount(TOPICS));
      Object.getPrototypeOf(actualCount).should.equal(Object.prototype);
    });

    it("should cancel subscriptions of these topics if the broker is destroyed", function()
    {
      const mb = new MessageBroker();
      const emptyTopics = [];

      mb.on('empty topic', function(topic) { emptyTopics.push(topic); });

      TOPICS.forEach(function(topic) { mb.subscribe(topic); });

      mb.destroy();

      emptyTopics.sort().should.eql(TOPICS.slice().sort());
      mb.count().should.eql({});
    });

    it("should support these topics in a sandbox", function()
    {
      const mb = new MessageBroker();
      const sb = mb.sandbox();
      let calls = 0;

      sb.subscribe('constructor', function() { ++calls; });
      sb.subscribe('__proto__', function() { ++calls; });
      sb.publish('constructor');
      sb.publish('__proto__');
      sb.unsubscribe('constructor');
      sb.publish('constructor');

      calls.should.equal(2);
      mb.count().should.eql(createCount(['__proto__']));

      sb.destroy();

      mb.count().should.eql({});
    });
  });
});
