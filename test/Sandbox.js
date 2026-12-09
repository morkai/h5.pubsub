'use strict';

require('should');

const MessageBroker = require('../lib/MessageBroker');
const Sandbox = require('../lib/Sandbox');
const Subscription = require('../lib/Subscription');

describe("Sandbox", function()
{
  beforeEach(function()
  {
    this.mb = new MessageBroker();
    this.sb = this.mb.sandbox();
  });

  afterEach(function()
  {
    this.sb.destroy();
    this.mb.destroy();

    delete this.mb;
    delete this.sb;
  });

  describe("destroy", function()
  {
    it("should remove only listeners registered by the sandbox", function()
    {
      let sandboxHits = 0;
      let brokerHits = 0;

      this.sb.subscribe('a', function() { ++sandboxHits; });
      this.mb.subscribe('a', function() { ++brokerHits; });
      this.sb.destroy();
      this.mb.publish('a');

      sandboxHits.should.be.equal(0);
      brokerHits.should.be.equal(1);
    });

    it("should cancel only subscriptions made by the sandbox", function()
    {
      const actualCancelled = [];
      const expectedCancelled = [];

      this.mb.on('cancel', function(sub) { actualCancelled.push(sub); });
      this.mb.subscribe('a');
      this.mb.subscribe('broker.a');

      expectedCancelled.push(this.sb.subscribe('a'));
      expectedCancelled.push(this.sb.subscribe('sandbox.a'));

      this.sb.destroy();

      actualCancelled.should.be.eql(expectedCancelled);
    });

    it("should not throw if the sandbox was already destroyed", function()
    {
      this.sb.subscribe('a');
      this.sb.destroy();

      this.sb.destroy.bind(this.sb).should.not.throw();
    });

    it("should not cancel any subscriptions from the parent broker", function()
    {
      this.mb.subscribe('a');
      this.sb.subscribe('a');
      this.sb.destroy();

      this.mb.count().should.be.eql({a: 1});
    });

    it("should cancel all subscriptions if a cancel listener cancels the next subscription", function()
    {
      const sub1 = this.sb.subscribe('a');
      const sub2 = this.sb.subscribe('b');

      sub1.on('cancel', function() { sub2.cancel(); });

      this.sb.destroy();

      sub1.isCancelled().should.be.true();
      sub2.isCancelled().should.be.true();
      this.mb.count().should.be.eql({});
    });

    it("should not throw if a cancel listener subscribes", function()
    {
      const sb = this.sb;

      sb.subscribe('a').on('cancel', function() { sb.subscribe('b'); });

      sb.destroy.bind(sb).should.not.throw();
    });
  });

  describe("after destroy", function()
  {
    beforeEach(function()
    {
      this.sb.subscribe('a');
      this.sb.destroy();
    });

    it("destroy should not throw", function()
    {
      this.sb.destroy.bind(this.sb).should.not.throw();
    });

    it("sandbox should not throw", function()
    {
      const sb = this.sb;

      (function()
      {
        const childSb = sb.sandbox();

        childSb.subscribe('a');
        childSb.publish('a');
        childSb.unsubscribe('a');
        childSb.destroy();
      }).should.not.throw();
    });

    it("publish should not throw", function()
    {
      this.sb.publish.bind(this.sb, 'a', 'b', {}).should.not.throw();
    });

    it("subscribe should not throw", function()
    {
      const sb = this.sb;

      function noop() {}

      (function()
      {
        sb.subscribe('a', noop)
          .on('message', noop)
          .on('cancel', noop)
          .off('message', noop)
          .setLimit(1)
          .setFilter(noop);
      }).should.not.throw();
    });

    it("unsubscribe should not throw", function()
    {
      this.sb.unsubscribe.bind(this.sb, 'a').should.not.throw();
      this.sb.unsubscribe.bind(this.sb).should.not.throw();
    });

    it("removeSubscription should not throw for a late cancel event", function()
    {
      const sub = new Subscription('1', 'a');

      sub.on('cancel', this.sb.removeSubscription);

      sub.cancel.bind(sub).should.not.throw();
    });
  });

  describe("sandbox", function()
  {
    it("should return an instance of Sandbox bound to the creating Sandbox", function()
    {
      const sb = this.sb.sandbox();
      let hits = 0;

      sb.should.an.instanceOf(Sandbox);

      this.sb.publish = function() { ++hits; };

      sb.publish('hello', 'world!');

      hits.should.equal(1);
    });
  });

  describe("publish", function()
  {
    it("should publish to parent broker", function()
    {
      let actualArgs = null;
      const expectedArgs = ['a', 'b', {a: 'b'}];

      this.mb.on('message', function()
      {
        actualArgs = Array.prototype.slice.call(arguments);
      });

      this.sb.publish.apply(this.sb, expectedArgs);

      actualArgs.should.be.eql(expectedArgs);
    });

    it("should return self", function()
    {
      this.sb.publish('a').should.be.equal(this.sb);
    });
  });

  describe("subscribe", function()
  {
    it("should add subscription for the specified topic", function()
    {
      let hits = 0;

      this.mb.on('new topic', function() { ++hits; });

      this.sb.subscribe('a');

      hits.should.be.equal(1);
    });

    it("should return an instance of Subscription with the specified topic", function()
    {
      const sub = this.sb.subscribe('a');

      sub.should.be.an.instanceOf(Subscription);
      sub.getTopic().should.be.equal('a');
    });

    it("should return an instance of Subscription with the specified message listener", function()
    {
      let hits = 0;

      const sub = this.sb.subscribe('a', function() { ++hits; });

      sub.should.be.an.instanceOf(Subscription);

      this.sb.publish('a');

      hits.should.be.equal(1);
    });

    it("should not throw if a listener of the parent broker destroys the sandbox", function()
    {
      const sb = this.sb;

      sb.subscribe('a');

      this.mb.on('subscribe', function() { sb.destroy(); });

      sb.subscribe.bind(sb, 'b').should.not.throw();
    });
  });

  describe("unsubscribe", function()
  {
    it("should cancel subscription for the specified topic", function()
    {
      let hits = 0;

      this.sb.subscribe('a').on('cancel', function() { ++hits; });

      this.sb.unsubscribe('a');

      hits.should.be.equal(1);
    });

    it("should cancel all subscriptions for the specified topic", function()
    {
      const actualTopics = [];

      function hitTopic(_, topic) { actualTopics.push(topic); }

      this.sb.subscribe('a', hitTopic);
      this.sb.subscribe('a', hitTopic);
      this.sb.subscribe('b', hitTopic);

      this.sb.unsubscribe('a');

      this.sb.publish('a');
      this.sb.publish('b');

      actualTopics.should.be.eql(['b']);
    });

    it("should not cancel any subscriptions from the parent broker", function()
    {
      const actual = [];

      this.mb.subscribe('a', function() { actual.push('mb'); });
      this.sb.subscribe('a', function() { actual.push('sb'); });

      this.sb.unsubscribe('a');
      this.sb.publish('a');

      actual.should.be.eql(['mb']);
    });

    it("should cancel all subscriptions if the topic is not specified", function()
    {
      const actualCancelled = [];
      const expectedCancelled = [
        this.sb.subscribe('a'),
        this.sb.subscribe('a'),
        this.sb.subscribe('b.c')
      ];

      this.mb.on('cancel', function(sub) { actualCancelled.push(sub); });

      this.sb.unsubscribe();

      actualCancelled.should.be.eql(expectedCancelled);
    });

    it("should not cancel any subscriptions from the parent broker if the topic is not specified", function()
    {
      const actual = [];

      this.mb.subscribe('a', function() { actual.push('mb'); });
      this.sb.subscribe('a', function() { actual.push('sb'); });

      this.sb.unsubscribe();
      this.sb.publish('a');

      actual.should.be.eql(['mb']);
    });

    it("should cancel all subscriptions if a cancel listener cancels the next subscription", function()
    {
      const sub1 = this.sb.subscribe('a');
      const sub2 = this.sb.subscribe('a');

      sub1.on('cancel', function() { sub2.cancel(); });

      this.sb.unsubscribe('a');

      sub1.isCancelled().should.be.true();
      sub2.isCancelled().should.be.true();
      this.mb.count().should.be.eql({});
    });
  });
});
