import { animation, style, animate, trigger, transition, useAnimation, query, animateChild, group, state } from '@angular/animations';

const hidden = { transform: 'translateX(120%)' };
const visible = { transform: 'translateX(0)' };
const timing = '1s ease-in';
export const openCloseTimingInt = 100;
const openCloseTimingString = '.1s';

const resetRoute = [
    style({ position: 'relative' }),
    query(':enter, :leave', [
        style({
            position: 'absolute',
            width: '100%'
        })
    ], { optional: true }),
];

export const routeTransition = trigger('routeTransition', [
    transition('* => *', [
        ...resetRoute,
        query(':enter', [
            style({ opacity: 0 })
        ], { optional: true }),
        group([
            query(
                ':leave',
                [style({ opacity: 1 }), animate('0.3s', style({ opacity: 0 }))],
                { optional: true }
            ),
            query(
                ':enter',
                [style({ opacity: 0 }), animate('0.3s', style({ opacity: 1 }))],
                { optional: true }
            ),
        ])
    ])
]);

export const openClose = trigger('openClose', [
    state(
        'open',
        style({
            opacity: 1
        }),
    ),
    state(
        'closed',
        style({
            opacity: 0
        }),
    ),
    transition('open => closed', [animate(openCloseTimingString)]),
    transition('closed => open', [animate(openCloseTimingString)])
]);